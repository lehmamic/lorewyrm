using DmTool.Application.Articles;

namespace DmTool.Server.GraphQL.Articles;

[GraphQLName("ArticleText")]
[GraphQLDescription("What an article says in one language. Its category, parent, references, stat block and loot are the same in all of them.")]
public sealed record ArticleTextModel(
    [property: GraphQLDescription("The language of the text, such as de.")] string Language,
    string Name,
    IReadOnlyList<string> Aliases,
    string? Summary,
    string? Role,
    string? Content,
    [property: GraphQLDescription("The texts of an NPC. Null for everything but a person of a campaign.")] ArticleNpcTextsModel? Npc)
{
    public static ArticleTextModel From(ArticleTextResponse text) =>
        new(
            text.Language,
            text.Name,
            text.Aliases,
            text.Summary,
            text.Role,
            text.Content,
            text.Npc is { } npc ? ArticleNpcTextsModel.From(npc) : null);
}
