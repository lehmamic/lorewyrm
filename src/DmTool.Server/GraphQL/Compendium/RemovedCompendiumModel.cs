using DmTool.Application.Compendium;

namespace DmTool.Server.GraphQL.Compendium;

[GraphQLName("RemovedCompendium")]
public sealed record RemovedCompendiumModel(
    IReadOnlyList<RemovedContentModel> Entries,
    [property: GraphQLDescription("Removed layers of entries that another pack still brings.")]
    IReadOnlyList<RemovedContentModel> Layers,
    IReadOnlyList<RemovedContentModel> Packs)
{
    public static RemovedCompendiumModel From(RemovedCompendiumResponse removed) =>
        new(
            [.. removed.Entries.Select(RemovedContentModel.From)],
            [.. removed.Layers.Select(RemovedContentModel.From)],
            [.. removed.Packs.Select(RemovedContentModel.From)]);
}
