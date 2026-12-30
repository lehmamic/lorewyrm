using DmTool.Domain.Compendium;

namespace DmTool.Application.Compendium;

public sealed record EntryFacetData(CompendiumEntryId Id, IReadOnlyList<LayerFacetData> Layers);
