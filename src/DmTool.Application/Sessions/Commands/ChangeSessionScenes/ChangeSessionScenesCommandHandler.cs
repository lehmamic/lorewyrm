using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Sessions.Commands.ChangeSessionScenes;

public sealed class ChangeSessionScenesCommandHandler(
    SessionEditor editor, IArticleRepository articles, IAuthorizationPolicy policy)
    : ICommandHandler<ChangeSessionScenesCommand, SessionResponse>
{
    public async ValueTask<SessionResponse> Handle(ChangeSessionScenesCommand command, CancellationToken cancellationToken) =>
        await editor.EditAsync(
            command.SessionId,
            policy,
            SessionParts.Scenes,
            (campaign, token) => articles.EnsurePlannedScenesAsync(
                command.StartSceneId, command.ExpectedSceneIds, campaign.Id, token),
            (session, now) => session.ChangeScenes(command.StartSceneId, command.ExpectedSceneIds, now),
            cancellationToken);
}
