using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Articles;
using NodaTime;

namespace DmTool.Application.Tests;

internal sealed class InMemoryArticleRepository : IArticleRepository
{
    private readonly List<Article> _articles = [];

    public IReadOnlyList<Article> All => _articles;

    public Action<Article>? CompetingChange { get; set; }

    public Article Seed(Article article)
    {
        _articles.Add(article);
        return article;
    }

    public void Replace(Article article) => _articles[_articles.FindIndex(one => one.Id == article.Id)] = article;

    public Task<Article?> FindByIdAsync(ArticleId id, CancellationToken cancellationToken) =>
        Task.FromResult(_articles.FirstOrDefault(article => article.Id == id));

    public Task<IReadOnlyList<Article>> ListByScopeAsync(ArticleScope scope, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<Article>>([.. _articles.Where(article => !article.IsDeleted && article.Scope == scope)]);

    public Task<IReadOnlyList<Article>> ListOutlinesByScopeAsync(ArticleScope scope, CancellationToken cancellationToken) =>
        ListByScopeAsync(scope, cancellationToken);

    public Task<IReadOnlyList<Article>> ListByIdsAsync(IReadOnlyCollection<ArticleId> ids, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<Article>>([.. _articles.Where(article => ids.Contains(article.Id))]);

    public Task AddAsync(Article article, CancellationToken cancellationToken)
    {
        _articles.Add(article);
        return Task.CompletedTask;
    }

    public Task UpdateAsync(Article article, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        if (CompetingChange is { } compete)
        {
            CompetingChange = null;
            compete(article);
            throw new ConcurrentChangeException();
        }

        return Task.CompletedTask;
    }

    public Task UpdateOrdersAsync(IReadOnlyList<Article> articles, Instant now, CancellationToken cancellationToken) =>
        Task.CompletedTask;
}
