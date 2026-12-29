using DmTool.Application.Compendium;

namespace DmTool.Server.GraphQL.Compendium;

[GraphQLName("ReferenceCounts")]
[GraphQLDescription("The number of objects that use something, per place. An object counts once per place.")]
public sealed record ReferenceCountsModel(
    int Characters,
    int Statblocks,
    int Loot,
    int Encounters,
    int MarkdownLinks,
    [property: GraphQLDescription("The entries, book sections and rule plugins that link to it.")] int Compendium)
{
    public static ReferenceCountsModel From(ReferenceCountsResponse counts) =>
        new(counts.Characters, counts.Statblocks, counts.Loot, counts.Encounters, counts.MarkdownLinks, counts.Compendium);
}
