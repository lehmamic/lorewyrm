using DmTool.Domain.Compendium;

namespace DmTool.Application.Compendium;

public sealed record EntryVersion(CompendiumEntryId Id, IReadOnlyList<LayerVersion> Layers)
{
    public LayerVersion? LayerOf(ContentPackId packId) => Layers.FirstOrDefault(layer => layer.PackId == packId);

    public bool IsOf(CompendiumEntry entry) =>
        Layers.Count == entry.Layers.Count
        && Layers.Zip(entry.Layers).All(layers => layers.First.IsOf(layers.Second));
}
