using DmTool.Domain.Articles;

namespace DmTool.Infrastructure.Persistence.Articles;

internal static class ArticleStatusDocuments
{
    public static ArticleStatusDocument From(ArticleStatus status) =>
        status switch
        {
            ArticleStatus.Draft => ArticleStatusDocument.Draft,
            ArticleStatus.Stub => ArticleStatusDocument.Stub,
            ArticleStatus.Published => ArticleStatusDocument.Published,
            ArticleStatus.Outdated => ArticleStatusDocument.Outdated,
            _ => throw new ArgumentOutOfRangeException(nameof(status), status, null),
        };

    public static ArticleStatus ToArticleStatus(this ArticleStatusDocument status) =>
        status switch
        {
            ArticleStatusDocument.Draft or ArticleStatusDocument.Canon => ArticleStatus.Draft,
            ArticleStatusDocument.Stub => ArticleStatus.Stub,
            ArticleStatusDocument.Published => ArticleStatus.Published,
            ArticleStatusDocument.Outdated => ArticleStatus.Outdated,
            _ => throw new ArgumentOutOfRangeException(nameof(status), status, null),
        };
}
