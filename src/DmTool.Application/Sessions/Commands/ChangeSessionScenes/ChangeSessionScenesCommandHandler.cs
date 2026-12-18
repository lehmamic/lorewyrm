using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Articles;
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
            (campaign, token) => articles.EnsureScenesAsync(
                wanted, campaign.Id, "A scene of the plan is not available in this campaign.", token),
            (session, now) => session.ChangeScenes(command.StartSceneId, command.ExpectedSceneIds, now),
            cancellationToken);
    }
}
