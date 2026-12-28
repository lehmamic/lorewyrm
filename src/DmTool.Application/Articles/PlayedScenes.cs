using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Sessions;
using NodaTime;

namespace DmTool.Application.Articles;

public sealed class PlayedScenes(IArticleRepository articles, ISessionRepository sessions)
{
    public const int MaxRetries = 3;

    public async Task MarkAsync(
        IReadOnlyCollection<ArticleId> sceneIds, Instant playedAt, CancellationToken cancellationToken)
    {
        foreach (var id in sceneIds)
        {
            await ChangeAsync(
                id,
                article =>
                {
                    if (article.CanBePlayed)
                    {
                        article.MarkPlayed(playedAt);
                    }
                },
                cancellationToken);
        }
    }

    public async Task TakeBackAsync(
        CampaignId campaignId, Instant playedAt, IReadOnlySet<ArticleId> stillPlayed, CancellationToken cancellationToken)
    {
        var marked = (await articles.ListPlayedAtAsync(campaignId, playedAt, cancellationToken))
            .Where(article => !stillPlayed.Contains(article.Id))
            .ToList();

        if (marked.Count == 0)
        {
            return;
        }

        var played = (await sessions.ListByCampaignsAsync([campaignId], cancellationToken))
            .Where(session => session.Status == SessionStatus.Played)
            .ToList();

        foreach (var id in marked.Select(article => article.Id))
        {
            var other = played
                .Where(session => session.Run.Value.SceneIds().Contains(id))
                .Max(session => session.PlayedAt);

            await ChangeAsync(id, article => article.TakeBackPlayed(playedAt, other), cancellationToken);
        }
    }

    private async Task ChangeAsync(ArticleId id, Action<Article> change, CancellationToken cancellationToken)
    {
        for (var attempt = 0; ; attempt++)
        {
            if (await articles.FindByIdAsync(id, cancellationToken) is not { } article)
            {
                return;
            }

            var before = article.Played;
            change(article);

            if (article.Played == before)
            {
                return;
            }

            try
            {
                await articles.UpdateAsync(article, cancellationToken);
                return;
            }
            catch (ConcurrentChangeException) when (attempt < MaxRetries)
            {
                continue;
            }
        }
    }
}
