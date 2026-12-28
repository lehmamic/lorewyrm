using DmTool.Domain.Articles;

namespace DmTool.Infrastructure.Persistence.Articles;

internal static class ArticleStatusDocuments
{
    // Ready is stored as a draft with a flag, because an older server cannot read an unknown status.
    public static (ArticleStatusDocument Status, bool? IsReady) From(ArticleStatus status) =>
        status switch
        {
            ArticleStatus.Draft => (ArticleStatusDocument.Draft, null),
            ArticleStatus.Stub => (ArticleStatusDocument.Stub, null),
            ArticleStatus.Ready => (ArticleStatusDocument.Draft, true),
            ArticleStatus.Published => (ArticleStatusDocument.Published, null),
            ArticleStatus.Outdated => (ArticleStatusDocument.Outdated, null),
            _ => throw new ArgumentOutOfRangeException(nameof(status), status, null),
        };

    public static ArticleStatus ToArticleStatus(this ArticleStatusDocument status, bool? isReady) =>
        status switch
        {
            ArticleStatusDocument.Draft when isReady == true => ArticleStatus.Ready,
            ArticleStatusDocument.Draft or ArticleStatusDocument.Canon => ArticleStatus.Draft,
            ArticleStatusDocument.Stub => ArticleStatus.Stub,
            ArticleStatusDocument.Ready => ArticleStatus.Ready,
            ArticleStatusDocument.Published => ArticleStatus.Published,
            ArticleStatusDocument.Outdated => ArticleStatus.Outdated,
            _ => throw new ArgumentOutOfRangeException(nameof(status), status, null),
        };
}
