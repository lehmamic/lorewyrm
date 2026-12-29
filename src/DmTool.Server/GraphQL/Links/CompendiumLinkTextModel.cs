using DmTool.Application.Links;

namespace DmTool.Server.GraphQL.Links;

[GraphQLName("CompendiumLinkText")]
[GraphQLDescription("What a compendium entry is called in one language.")]
public sealed record CompendiumLinkTextModel(
    string Language,
    [property: GraphQLDescription("Null when the entry has only forms in this language.")] string? Name,
    IReadOnlyList<string> WordForms,
    IReadOnlyList<string> ListForms)
{
    public static CompendiumLinkTextModel From(CompendiumLinkTextResponse text) =>
        new(text.Language, text.Name, text.WordForms, text.ListForms);
}
