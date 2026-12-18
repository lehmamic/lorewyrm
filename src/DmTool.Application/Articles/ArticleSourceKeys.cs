using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Exceptions;
using DmTool.Domain.Articles;

namespace DmTool.Application.Articles;

internal static class ArticleSourceKeys
{
    public static async Task EnsureSourceKeyIsFreeAsync(
        this IArticleRepository articles, Article article, CancellationToken cancellationToken)
    {
        if (article.SourceKey is null)
        {
            return;
        }

        var live = await articles.ListByScopeAsync(article.Scope, cancellationToken);

        if (live.Any(other => other.Id != article.Id && other.SourceKey == article.SourceKey))
        {
            throw new ConflictException($"An article with the source key '{article.SourceKey}' already exists here.");
        }
    }
}
