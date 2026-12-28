using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Sessions;
using NodaTime;

namespace DmTool.Application.Articles;

public sealed class PlayedScenes(IArticleRepository articles, ISessionRepository sessions)
{
    public const int MaxRetries = 3;

    public Task SettleAsync(PlayedPath before, Session session, CancellationToken cancellationToken)
    {
        var after = PlayedPath.Of(session);

        return (before.PlayedAt ?? after.PlayedAt) is { } playedAt
            ? SettleAsync(session.Id, session.CampaignId, before.ScenesChangedTo(after), playedAt, cancellationToken)
            : Task.CompletedTask;
    }

    private async Task SettleAsync(
        SessionId sessionId,
        CampaignId campaignId,
        IReadOnlyCollection<ArticleId> sceneIds,
        Instant formerlyPlayedAt,
        CancellationToken cancellationToken)
    {
        var open = sceneIds;

        for (var attempt = 0; open.Count > 0; attempt++)
        {
            var scenes = await articles.ListByIdsAsync(open, cancellationToken);
            var played = (await sessions.ListByCampaignsAsync([campaignId], cancellationToken))
                .Where(session => session.Status == SessionStatus.Played)
                .ToList();
            var conflicts = new List<ArticleId>();

            foreach (var scene in scenes.Where(scene => scene.CanBePlayed))
            {
                Settle(scene, sessionId, formerlyPlayedAt, [.. played.Where(session => session.SceneIdsOfPath().Contains(scene.Id))]);

                try
                {
                    // Saved even when nothing changed, so that an overlapping command gets a conflict and reads the sessions again.
                    await articles.UpdateAsync(scene, cancellationToken);
                }
                catch (ConcurrentChangeException) when (attempt < MaxRetries)
                {
                    conflicts.Add(scene.Id);
                }
            }

            open = conflicts;
        }
    }

    private static void Settle(
        Article scene, SessionId sessionId, Instant formerlyPlayedAt, IReadOnlyList<Session> playedIn)
    {
        var playedAt = playedIn.FirstOrDefault(session => session.Id == sessionId)?.PlayedAt;

        if (playedAt != formerlyPlayedAt)
        {
            scene.TakeBackPlayed(formerlyPlayedAt, playedIn.Max(session => session.PlayedAt));
        }

        if (playedAt is { } at)
        {
            scene.MarkPlayed(at);
        }
    }
}
