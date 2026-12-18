using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Exceptions;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.Sessions.Commands.ChangeSessionScenes;

public sealed class ChangeSessionScenesCommandHandler(
    SessionEditor editor, IArticleRepository articles, IAuthorizationPolicy policy)
    : ICommandHandler<ChangeSessionScenesCommand, SessionResponse>
{
    public async ValueTask<SessionResponse> Handle(ChangeSessionScenesCommand command, CancellationToken cancellationToken)
    {
        ArticleId[] wanted =
        [
            .. command.ExpectedSceneIds.Concat(command.StartSceneId is { } start ? [start] : []).Distinct(),
        ];

        return await editor.EditAsync(
            command.SessionId,
            policy,
            SessionParts.Scenes,
            (campaign, token) => EnsureScenesAsync(wanted, campaign.Id, token),
            (session, now) => session.ChangeScenes(command.StartSceneId, command.ExpectedSceneIds, now),
            cancellationToken);
    }

    private async Task EnsureScenesAsync(ArticleId[] wanted, CampaignId campaignId, CancellationToken cancellationToken)
    {
        if (wanted.Length == 0)
        {
            return;
        }

        var found = await articles.ListByIdsAsync(wanted, cancellationToken);

        if (found.Count(article => article.IsSceneOf(campaignId)) != wanted.Length)
        {
            throw new ReferenceNotFoundException("A scene of the plan is not available in this campaign.");
        }
    }
}
