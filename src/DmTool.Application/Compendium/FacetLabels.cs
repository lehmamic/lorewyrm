using System.Globalization;
using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Compendium;

internal sealed class FacetLabels(IReadOnlyList<CatalogFacet> facets, string locale)
{
    public IEnumerable<string> EntryValues(IEnumerable<EntryReading> entries) =>
        entries.SelectMany(entry => Of(entry.SystemId, entry.Type)
            .Where(facet => facet.EntryType is not null)
            .SelectMany(facet => RawValues(entry, facet)));

    public IEnumerable<string> EntryValues(RuleSystemId systemId, string type, IEnumerable<EntryFacet> values)
    {
        var keys = Of(systemId, type).Where(facet => facet.EntryType is not null).Select(facet => facet.Key).ToHashSet(StringComparer.Ordinal);
        return values.Where(value => keys.Contains(value.Key)).Select(value => value.Value);
    }

    public bool NamesEntries(RuleSystemId systemId, string key) =>
        facets.Any(facet => facet.SystemId == systemId && facet.Key == key && facet.EntryType is not null);

    public CatalogFacet? Find(RuleSystemId systemId, string type, string key) =>
        Of(systemId, type).FirstOrDefault(facet => facet.Key == key);

    public IReadOnlyList<EntryFacetResponse> Of(EntryReading entry, EntryTargets targets) =>
        [
            .. Of(entry.SystemId, entry.Type)
                .Select(facet => new EntryFacetResponse(
                    facet.Key,
                    facet.Label(locale),
                    [.. ValuesOf(facet, entry, targets).Select(value => value.Label)]))
                .Where(facet => facet.Values.Count > 0),
        ];

    public IReadOnlyList<FacetValue> ValuesOf(CatalogFacet facet, EntryReading entry, EntryTargets targets) =>
        facet.EntryType is null
            ? [.. RawValues(entry, facet).Select(value => new FacetValue(facet.ValueLabel(value, locale), null))]
            :
            [
                .. RawValues(entry, facet)
                    .Select(targets.Find)
                    .OfType<EntryTarget>()
                    .DistinctBy(target => target.Id)
                    .Select(target => new FacetValue(target.Name, target.Id)),
            ];

    public IReadOnlyList<CompendiumFacetResponse> Filters(
        RuleSystemId systemId,
        string type,
        IReadOnlyDictionary<EntryFacet, int> counts,
        EntryTargets targets,
        string? mainKey) =>
        [
            .. Of(systemId, type)
                .Select(facet => new CompendiumFacetResponse(
                    facet.Key,
                    facet.Label(locale),
                    facet.EntryType is null ? Values(facet, counts) : EntryOptions(facet, counts, targets),
                    facet.Key == mainKey))
                .Where(facet => facet.Values.Count > 0),
        ];

    private IEnumerable<CatalogFacet> Of(RuleSystemId systemId, string type) =>
        facets.Where(facet => facet.SystemId == systemId && facet.Type == type);

    private static IEnumerable<string> RawValues(EntryReading entry, CatalogFacet facet) =>
        entry.Facets.Where(value => value.Key == facet.Key).Select(value => value.Value);

    private static IReadOnlyList<CompendiumFacetValueResponse> EntryOptions(
        CatalogFacet facet, IReadOnlyDictionary<EntryFacet, int> counts, EntryTargets targets) =>
        [
            .. counts.Where(count => count.Key.Key == facet.Key)
                .Select(count => (Target: targets.Find(count.Key.Value), count.Value))
                .Where(count => count.Target is not null)
                .GroupBy(count => count.Target!, count => count.Value)
                .Select(group => new CompendiumFacetValueResponse(group.Key.Id, group.Key.Name, group.Sum()))
                .OrderBy(value => value.Label, StringComparer.InvariantCultureIgnoreCase),
        ];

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
