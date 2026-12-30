using DmTool.Domain.Articles;
using NodaTime;

namespace DmTool.Application.Abstractions.Persistence;

public interface IArticleRepository
{
    Task<Article?> FindByIdAsync(ArticleId id, CancellationToken cancellationToken);

    Task<IReadOnlyList<Article>> ListByScopeAsync(ArticleScope scope, CancellationToken cancellationToken);

    // For lists: without contents, NPC texts and NPC details. Saving such an article fails.
    Task<IReadOnlyList<Article>> ListOutlinesByScopeAsync(ArticleScope scope, CancellationToken cancellationToken);

    Task<IReadOnlyList<Article>> ListByIdsAsync(IReadOnlyCollection<ArticleId> ids, CancellationToken cancellationToken);

    Task AddAsync(Article article, CancellationToken cancellationToken);

    Task UpdateAsync(Article article, CancellationToken cancellationToken);

    Task UpdateOrdersAsync(IReadOnlyList<Article> articles, Instant now, CancellationToken cancellationToken);
}
