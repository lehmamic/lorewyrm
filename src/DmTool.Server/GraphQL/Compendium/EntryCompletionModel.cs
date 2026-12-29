using DmTool.Application.Compendium;

namespace DmTool.Server.GraphQL.Compendium;

[GraphQLName("EntryCompletion")]
[GraphQLDescription("What the book of an entry does not have, so that it comes from the SRD of the rule system.")]
public sealed record EntryCompletionModel(
    [property: GraphQLDescription("The id of the source the parts come from.")] string Source,
    int? Page,
    [property: GraphQLDescription(
        "The parts, named as in omits of a content pack: image, tags, choices, data.<key>, description.<language> and so on.")]
    IReadOnlyList<string> Parts,
    [property: GraphQLIgnore] string SystemId,
    [property: GraphQLIgnore] string PackId,
    [property: GraphQLIgnore] string Locale)
{
    public static EntryCompletionModel From(EntryCompletionResponse completion, string systemId, string locale) =>
        new(completion.Source, completion.Page, completion.Parts, systemId, completion.PackId, locale);
}
