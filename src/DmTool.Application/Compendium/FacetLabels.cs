using System.Globalization;
using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Compendium;

internal sealed class FacetLabels(IReadOnlyList<CatalogFacet> facets, string locale)
{
    public IReadOnlyList<EntryFacetResponse> Of(CompendiumEntry entry, SourceAccess access)
    {
        var values = entry.SelectFacets(access);
        return
        [
            .. Of(entry.SystemId, entry.Type)
                .Select(facet => new EntryFacetResponse(
                    facet.Definition.Key,
                    facet.Label(locale),
                    [
                        .. values.Where(value => value.Key == facet.Definition.Key)
                            .Select(value => facet.ValueLabel(value.Value, locale)),
                    ]))
                .Where(facet => facet.Values.Count > 0),
        ];
    }

    public IReadOnlyList<CompendiumFacetResponse> Filters(
        RuleSystemId systemId, string type, IReadOnlyDictionary<EntryFacet, int> counts) =>
        [
            .. Of(systemId, type)
                .Select(facet => new CompendiumFacetResponse(
                    facet.Definition.Key, facet.Label(locale), Values(facet, counts)))
                .Where(facet => facet.Values.Count > 0),
        ];

    private IEnumerable<CatalogFacet> Of(RuleSystemId systemId, string type) =>
        facets.Where(facet => facet.SystemId == systemId && facet.Definition.Type == type);

    private IReadOnlyList<CompendiumFacetValueResponse> Values(
        CatalogFacet facet, IReadOnlyDictionary<EntryFacet, int> counts)
    {
        var labelled = facet.Definition.Values.Select(value => value.Value).ToList();
        return
        [
            .. counts.Where(count => count.Key.Key == facet.Definition.Key)
                .Select(count => new CompendiumFacetValueResponse(
                    count.Key.Value, facet.ValueLabel(count.Key.Value, locale), count.Value))
                .OrderBy(value => labelled.IndexOf(value.Value) is var index && index < 0 ? int.MaxValue : index)
                .ThenBy(value => Number(value.Value) ?? double.MaxValue)
                .ThenBy(value => value.Label, StringComparer.OrdinalIgnoreCase),
        ];
    }

    private static double? Number(string value) =>
        value.Split('/') switch
        {
            [var whole] when Parse(whole) is { } number => number,
            [var numerator, var denominator] when Parse(numerator) is { } top && Parse(denominator) is > 0 and { } bottom => top / bottom,
            _ => null,
        };

    private static double? Parse(string value) =>
        double.TryParse(value, NumberStyles.Float, CultureInfo.InvariantCulture, out var number) ? number : null;
}
