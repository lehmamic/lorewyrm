using DmTool.Application.Articles;
using DmTool.Application.Authorization;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using Mediator;
using NodaTime;

namespace DmTool.Application.Sessions.Commands.MarkSessionPlayed;

public sealed class MarkSessionPlayedCommandHandler(
    SessionEditor editor, PlayedScenes playedScenes, IAuthorizationPolicy policy)
    : ICommandHandler<MarkSessionPlayedCommand, SessionResponse>
{
    public async ValueTask<SessionResponse> Handle(MarkSessionPlayedCommand command, CancellationToken cancellationToken)
    {
        (CampaignId CampaignId, Instant At, ArticleId[] Scenes)? played = null;
        var response = await editor.EditAsync(
            command.SessionId,
            policy,
            SessionParts.Schedule,
            (session, now) =>
            {
                session.MarkPlayed(now);
                played = session.PlayedAt is { } playedAt
                    ? (session.CampaignId, playedAt, [.. session.Run.Value.SceneIds()])
                    : null;
            },
            cancellationToken);

        if (played is var (campaignId, at, scenes))
        {
            await playedScenes.SettleAsync(command.SessionId, campaignId, scenes, at, cancellationToken);
        }

        return response;
    }
}
