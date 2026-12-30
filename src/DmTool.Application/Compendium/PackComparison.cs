using System.Text.Json;
using DmTool.Application.Characters;
using DmTool.Application.Characters.Workflows;
using DmTool.Domain.Compendium;

namespace DmTool.Application.Compendium;

internal sealed class PackComparison
{
    private readonly IReadOnlyCollection<CompendiumEntry> _entries;
    private readonly Dictionary<string, JsonElement> _pluginEntries;
    private readonly PluginEntryFilter[] _ofWorkflows;
    private readonly Dictionary<string, IReadOnlyList<PluginEntryFilter>> _ofPluginEntries;

    public PackComparison(IReadOnlyCollection<CompendiumEntry> entries, string pluginPack)
    {
        using var document = JsonDocument.Parse(pluginPack);
        var pack = document.RootElement.Clone();
        _entries = [.. entries.Where(entry => !entry.IsRemoved)];
        _pluginEntries = pack.GetProperty("entries").EnumerateArray()
            .GroupBy(entry => entry.GetProperty("id").GetString()!, StringComparer.Ordinal)
            .ToDictionary(entries => entries.Key, entries => entries.Last(), StringComparer.Ordinal);
        _ofWorkflows = [.. ChoiceFilters.OfWorkflows(pack)];
        _ofPluginEntries = _pluginEntries.ToDictionary(
            entry => entry.Key,
            IReadOnlyList<PluginEntryFilter> (entry) => [.. ChoiceFilters.In(entry.Value)],
            StringComparer.Ordinal);
        foreach (var entry in _entries)
        {
            if (entry.SrdOfPlugin is { } srd)
            {
                _ofPluginEntries[entry.Id.Value] = ChoiceFilters.Of(srd.Rules);
            }
        }
    }

    public PackOverviewResponse OverviewOf(ContentPack pack)
    {
        var composed = _entries
            .Select(entry => (entry.Id, Composition: entry.CompositionOf(pack.Id), entry.SrdOfPlugin))
            .Where(entry => entry.Composition is not null)
            .Select(entry => (entry.Id, Composition: entry.Composition!, entry.SrdOfPlugin))
            .OrderBy(entry => entry.Id.Value, StringComparer.Ordinal)
            .ToArray();

        return new PackOverviewResponse(
            pack.Id.Value,
            pack.Version,
            composed.Count(entry => entry.Composition.Srd is not null),
            FieldsOf([.. composed.Select(entry => (entry.Id.Value, entry.Composition))]),
            [.. LostTags(composed)],
            [
                .. composed.SelectMany(
                    entry => entry.Composition.OmitsWithoutEffect.Order(StringComparer.Ordinal),
                    (entry, field) => new OmitWithoutEffectResponse(entry.Id.Value, field)),
            ]);
    }

    private static PackFieldOverviewResponse[] FieldsOf(IReadOnlyCollection<(string Id, EntryComposition Composition)> composed)
    {
        var (overridden, omitted, received) = (
            ByField(composition => composition.Overridden),
            ByField(composition => composition.Omitted),
            ByField(composition => composition.Received));
        return
        [
            .. new[] { overridden, omitted, received }
                .SelectMany(ids => ids.Select(field => field.Key))
                .Distinct()
                .Order(StringComparer.Ordinal)
                .Select(field => new PackFieldOverviewResponse(field, [.. overridden[field]], [.. omitted[field]], [.. received[field]])),
        ];

        ILookup<string, string> ByField(Func<EntryComposition, IReadOnlyList<string>> fieldsOf) =>
            composed.SelectMany(entry => fieldsOf(entry.Composition), (entry, field) => (field, entry.Id))
                .ToLookup(item => item.field, item => item.Id, StringComparer.Ordinal);
    }

    private IEnumerable<LostTagResponse> LostTags(
        IReadOnlyCollection<(CompendiumEntryId Id, EntryComposition Composition, EntryView? SrdOfPlugin)> composed)
    {
        var shown = composed
            .Where(entry => entry.Composition.Shown.Kind == SourceKind.Book || entry.SrdOfPlugin is null)
            .ToArray();
        var shownIds = shown.Select(entry => entry.Id.Value).ToHashSet(StringComparer.Ordinal);
        PluginEntryFilter[] filters =
        [
            .. _ofWorkflows
                .Concat(_ofPluginEntries.Where(entry => !shownIds.Contains(entry.Key)).SelectMany(entry => entry.Value))
                .Concat(shown.SelectMany(entry => ChoiceFilters.Of(entry.Composition.Shown.Rules)))
                .Where(filter => filter.Tags is not null || filter.AnyTags is not null),
        ];

        return shown
            .Where(entry => !entry.Composition.Omitted.Contains(EntryPart.Tags))
            .SelectMany(
                entry => LostTags(entry.Id, TagsOfPlugin(entry.Id, entry.SrdOfPlugin), entry.Composition.Shown.Tags, filters),
                (entry, tag) => new LostTagResponse(entry.Id.Value, tag));
    }

    private IReadOnlyList<string> TagsOfPlugin(CompendiumEntryId id, EntryView? srd) =>
        srd?.Tags ?? (_pluginEntries.TryGetValue(id.Value, out var entry) ? PluginTexts.Strings(entry, "tags") : []);

    private static IEnumerable<string> LostTags(
        CompendiumEntryId id, IReadOnlyList<string> ofPlugin, IReadOnlyList<string> own, IEnumerable<PluginEntryFilter> filters)
    {
        string[] lost = [.. ofPlugin.Except(own)];
        return lost.Length == 0
            ? []
            : filters
                .Where(filter => filter.Matches(id.Value, id.Type, ofPlugin) && !filter.Matches(id.Value, id.Type, own))
                .SelectMany(filter => (filter.Tags ?? [])
                    .Concat(filter.AnyTags?.Any(own.Contains) == false ? filter.AnyTags : []))
                .Intersect(lost)
                .Order(StringComparer.Ordinal);
    }
}
