using DmTool.Domain.Articles;

namespace DmTool.Server.GraphQL.Articles;

internal static class ArticleStatusModels
{
    public static ArticleStatusModel From(ArticleStatus status) =>
        status switch
        {
            ArticleStatus.Draft => ArticleStatusModel.Draft,
            ArticleStatus.Stub => ArticleStatusModel.Stub,
            ArticleStatus.Published => ArticleStatusModel.Published,
            ArticleStatus.Outdated => ArticleStatusModel.Outdated,
            _ => throw new ArgumentOutOfRangeException(nameof(status), status, null),
        };

    public static ArticleStatus ToArticleStatus(this ArticleStatusModel status) =>
        status switch
        {
            ArticleStatusModel.Draft or ArticleStatusModel.Canon => ArticleStatus.Draft,
            ArticleStatusModel.Stub => ArticleStatus.Stub,
            ArticleStatusModel.Published => ArticleStatus.Published,
            ArticleStatusModel.Outdated => ArticleStatus.Outdated,
            _ => throw new ArgumentOutOfRangeException(nameof(status), status, null),
        };
}
