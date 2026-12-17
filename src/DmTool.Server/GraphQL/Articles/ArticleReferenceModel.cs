using DmTool.Application.Articles;

namespace DmTool.Server.GraphQL.Articles;

[GraphQLName("ArticleReference")]
public sealed record ArticleReferenceModel(string Field, ArticleSummaryModel Target)
{
    public static ArticleReferenceModel From(ArticleReferenceResponse reference) =>
        new(reference.Field, ArticleSummaryModel.From(reference.Target));
}
