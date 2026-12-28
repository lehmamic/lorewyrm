using DmTool.Application.Articles;
using DmTool.Application.Authorization;
using DmTool.Domain.Articles;
using Mediator;
using NodaTime;

namespace DmTool.Application.Sessions.Commands.MarkSessionPlayed;

public sealed class MarkSessionPlayedCommandHandler(
    SessionEditor editor, PlayedScenes playedScenes, IAuthorizationPolicy policy)
    : ICommandHandler<MarkSessionPlayedCommand, SessionResponse>
{
    public async ValueTask<SessionResponse> Handle(MarkSessionPlayedCommand command, CancellationToken cancellationToken)
    {
        Instant? playedAt = null;
        ArticleId[] scenes = [];
        var response = await editor.EditAsync(
            command.SessionId,
            policy,
            SessionParts.Schedule,
            (session, now) =>
            {
                session.MarkPlayed(now);
                playedAt = session.PlayedAt;
                scenes = [.. session.Run.Value.SceneIds()];
            },
            cancellationToken);

        if (playedAt is { } played)
        {
            await playedScenes.MarkAsync(scenes, played, cancellationToken);
        }

        return response;
    }
}
