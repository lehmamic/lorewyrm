using DmTool.Domain.Compendium;

namespace DmTool.Application.Compendium;

internal sealed record FacetValues(IReadOnlyList<EntryFacet> Facets, IReadOnlyList<string> UnreadableKeys)
{
    public static FacetValues None { get; } = new([], []);
}
