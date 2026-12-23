using System.Globalization;
using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Compendium;

internal sealed class FacetLabels(IReadOnlyList<CatalogFacet> facets, string locale)
{
    public IReadOnlyList<EntryFacetResponse> Of(EntryReading entry) =>
        [
            .. Of(entry.SystemId, entry.Type)
                .Select(facet => new EntryFacetResponse(
                    facet.Key,
                    facet.Label(locale),
                    [
                        .. entry.Facets.Where(value => value.Key == facet.Key)
                            .Select(value => facet.ValueLabel(value.Value, locale)),
                    ]))
                .Where(facet => facet.Values.Count > 0),
        ];

    public IReadOnlyList<CompendiumFacetResponse> Filters(
        RuleSystemId systemId, string type, IReadOnlyDictionary<EntryFacet, int> counts) =>
        [
            .. Of(systemId, type)
                .Select(facet => new CompendiumFacetResponse(
                    facet.Key, facet.Label(locale), Values(facet, counts)))
                .Where(facet => facet.Values.Count > 0),
        ];

    private IEnumerable<CatalogFacet> Of(RuleSystemId systemId, string type) =>
        facets.Where(facet => facet.SystemId == systemId && facet.Type == type);

    private IReadOnlyList<CompendiumFacetValueResponse> Values(
        CatalogFacet facet, IReadOnlyDictionary<EntryFacet, int> counts)
    {
        var counted = counts.Where(count => count.Key.Key == facet.Key).ToArray();
        var isNumeric = counted.All(count => Number(count.Key.Value) is not null);
        var labelled = facet.LabelledValues.Index().ToDictionary(value => value.Item, value => value.Index, StringComparer.Ordinal);
        return
        [
            .. counted
                .Select(count => new CompendiumFacetValueResponse(
                    count.Key.Value, facet.ValueLabel(count.Key.Value, locale), count.Value))
                .OrderBy(value => isNumeric ? 0 : labelled.GetValueOrDefault(value.Value, int.MaxValue))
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
