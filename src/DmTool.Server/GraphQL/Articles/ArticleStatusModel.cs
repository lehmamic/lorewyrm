namespace DmTool.Server.GraphQL.Articles;

[GraphQLName("ArticleStatus")]
public enum ArticleStatusModel
{
    Draft,
    Stub,

    [GraphQLDeprecated("Replaced by PUBLISHED, never returned. Written as DRAFT.")]
    Canon,
    Outdated,

    [GraphQLDescription("Visible to players and readers.")]
    Published,
}
