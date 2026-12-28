using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using NodaTime;

namespace DmTool.Application.Abstractions.Persistence;

public interface IArticleRepository
{
    Task<Article?> FindByIdAsync(ArticleId id, CancellationToken cancellationToken);

    Task<IReadOnlyList<Article>> ListByScopeAsync(ArticleScope scope, CancellationToken cancellationToken);

    Task<IReadOnlyList<Article>> ListByIdsAsync(IReadOnlyCollection<ArticleId> ids, CancellationToken cancellationToken);

    Task<IReadOnlyList<Article>> ListPlayedAtAsync(CampaignId campaignId, Instant playedAt, CancellationToken cancellationToken);

    Task AddAsync(Article article, CancellationToken cancellationToken);

    Task UpdateAsync(Article article, CancellationToken cancellationToken);

    Task UpdateOrdersAsync(IReadOnlyList<Article> articles, Instant now, CancellationToken cancellationToken);
}
