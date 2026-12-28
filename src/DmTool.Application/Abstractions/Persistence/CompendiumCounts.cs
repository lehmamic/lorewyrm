using DmTool.Domain.Compendium;

namespace DmTool.Application.Abstractions.Persistence;

public sealed record CompendiumCounts(
    IReadOnlyDictionary<string, EntryCount> Types,
    IReadOnlyDictionary<EntryFacet, int> Facets);
