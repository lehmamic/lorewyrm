using DmTool.Application.Articles;

namespace DmTool.Server.GraphQL.Articles;

[GraphQLName("ArticleNpcTexts")]
public sealed record ArticleNpcTextsModel(
    string? Appearance,
    string? Background,
    [property: GraphQLDescription("Null for everyone but game masters.")] string? Motivation,
    [property: GraphQLDescription("Null for everyone but game masters.")] string? Relationships,
    [property: GraphQLDescription("Null for everyone but game masters.")] string? Rumours,
    [property: GraphQLDescription("Null for everyone but game masters.")] string? Secret)
{
    public static ArticleNpcTextsModel From(ArticleNpcTextsResponse npc) =>
        new(npc.Appearance, npc.Background, npc.Motivation, npc.Relationships, npc.Rumours, npc.Secret);
}
