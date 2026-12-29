using DmTool.Application.Links;

namespace DmTool.Server.GraphQL.Links;

[GraphQLName("CompendiumLinkTarget")]
public sealed record CompendiumLinkTargetModel(
    string EntryId,
    string Type,
    string Name,
    [property: GraphQLDescription("The former ids of this entry that still lead to it.")] IReadOnlyList<string> ReplacedIds,
    [property: GraphQLDescription("Further forms of the name that texts link like the name.")] IReadOnlyList<string> WordForms,
    [property: GraphQLDescription("Short names that only count in a list of terms.")] IReadOnlyList<string> ListForms,
    [property: GraphQLDescription("The names and forms in every language, so that a text links in whatever language it is written.")]
    IReadOnlyList<CompendiumLinkTextModel> Texts)
{
    public static CompendiumLinkTargetModel From(CompendiumLinkTargetResponse target) =>
        new(
            target.EntryId,
            target.Type,
            target.Name,
            target.ReplacedIds,
            target.WordForms,
            target.ListForms,
            [.. target.Texts.Select(CompendiumLinkTextModel.From)]);
}
