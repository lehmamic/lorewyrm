using DmTool.Domain.Compendium;

namespace DmTool.Application.Compendium;

public sealed record EntryVersion(CompendiumEntryId Id, IReadOnlyList<LayerVersion> Layers)
{
    public LayerVersion? LayerOf(ContentPackId packId) => Layers.FirstOrDefault(layer => layer.PackId == packId);
}
