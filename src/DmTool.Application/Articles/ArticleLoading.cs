using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Articles;

namespace DmTool.Application.Articles;

internal static class ArticleLoading
{
    public static async Task<Article> LoadLiveAsync(
        this IArticleRepository articles, ArticleId id, CancellationToken cancellationToken) =>
        await articles.FindByIdAsync(id, cancellationToken) is { IsDeleted: false } article
            ? article
            : throw new ResourceNotFoundException("article");

    public static async Task<Article> LoadAsync(
        this IArticleRepository articles, ArticleId id, CancellationToken cancellationToken) =>
        await articles.FindByIdAsync(id, cancellationToken) ?? throw new ResourceNotFoundException("article");
}
