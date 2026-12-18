using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Exceptions;
using DmTool.Domain.Articles;
using DmTool.Domain.Sessions;
using Mediator;
using NodaTime;

namespace DmTool.Application.Sessions.Commands.ChangeSessionScenes;

public sealed class ChangeSessionScenesCommandHandler(
    ISessionRepository sessions,
    IArticleRepository articles,
    SessionAccess access,
    SessionResponses responses,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<ChangeSessionScenesCommand, SessionResponse>
{
    public async ValueTask<SessionResponse> Handle(ChangeSessionScenesCommand command, CancellationToken cancellationToken)
    {
        var session = await sessions.LoadLiveAsync(command.SessionId, cancellationToken);
        var campaign = await access.AuthorizeEditAsync(session, policy, cancellationToken);

        ArticleId[] wanted =
        [
            .. command.ExpectedSceneIds.Concat(command.StartSceneId is { } start ? [start] : []).Distinct(),
        ];
        await EnsureScenesAsync(wanted, session, cancellationToken);

        session.ChangeScenes(command.StartSceneId, command.ExpectedSceneIds, clock.GetCurrentInstant());
        await sessions.UpdateAsync(session, cancellationToken);

        return await responses.CreateAsync(session, campaign, cancellationToken);
    }

    private async Task EnsureScenesAsync(ArticleId[] wanted, Session session, CancellationToken cancellationToken)
    {
        if (wanted.Length == 0)
        {
            return;
        }

        var found = await articles.ListByIdsAsync(wanted, cancellationToken);

        if (found.Count(article => article.IsSceneOf(session.CampaignId)) != wanted.Length)
        {
            throw new ReferenceNotFoundException("A scene of the plan is not available in this campaign.");
        }
    }
}
