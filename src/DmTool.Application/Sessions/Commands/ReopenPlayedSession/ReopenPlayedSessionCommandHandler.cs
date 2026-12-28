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
        (Instant At, CampaignId CampaignId)? played = null;
        var response = await editor.EditAsync(
            command.SessionId,
            policy,
            SessionParts.Schedule,
            (session, now) =>
            {
                played = session.PlayedAt is { } playedAt ? (playedAt, session.CampaignId) : null;
                session.ReopenPlayed(now);
            },
            cancellationToken);

        if (played is var (at, campaignId))
        {
            await playedScenes.TakeBackAsync(campaignId, at, new HashSet<ArticleId>(), cancellationToken);
        }

        return response;
    }
}
