using DmTool.Application.Articles;
using DmTool.Application.Authorization;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using Mediator;
using NodaTime;

namespace DmTool.Application.Sessions.Commands.ReopenPlayedSession;

public sealed class ReopenPlayedSessionCommandHandler(
    SessionEditor editor, PlayedScenes playedScenes, IAuthorizationPolicy policy)
    : ICommandHandler<ReopenPlayedSessionCommand, SessionResponse>
{
    public async ValueTask<SessionResponse> Handle(ReopenPlayedSessionCommand command, CancellationToken cancellationToken)
    {
        (CampaignId CampaignId, Instant At, ArticleId[] Scenes)? played = null;
        var response = await editor.EditAsync(
            command.SessionId,
            policy,
            SessionParts.Schedule,
            (session, now) =>
            {
                played = session.PlayedAt is { } playedAt
                    ? (session.CampaignId, playedAt, [.. session.Run.Value.SceneIds()])
                    : null;
                session.ReopenPlayed(now);
            },
            cancellationToken);

        if (played is var (campaignId, at, scenes))
        {
            await playedScenes.SettleAsync(command.SessionId, campaignId, scenes, at, cancellationToken);
        }

        return response;
    }
}
