using DmTool.Domain.Compendium;

namespace DmTool.Application.Compendium;

internal sealed class PackValueNames
{
    private readonly IReadOnlyDictionary<string, LocalizedText> _labels;

    private PackValueNames(IReadOnlyDictionary<string, LocalizedText> labels) => _labels = labels;

    public static PackValueNames None { get; } = new(new Dictionary<string, LocalizedText>(StringComparer.Ordinal));

    public IReadOnlyDictionary<string, LocalizedText> Labels => _labels;

    // Why: a retired pack still counts, its entries still resolve
    public static PackValueNames Of(IEnumerable<ContentPack> packs) =>
        new(packs
            .OrderBy(pack => pack.IsRetired)
            .ThenBy(pack => pack.Id.Value, StringComparer.Ordinal)
            .SelectMany(pack => pack.Values)
            .DistinctBy(value => value.Key)
            .ToDictionary(value => value.Key, value => value.Label, StringComparer.Ordinal));

    public string? Find(string key, string locale) =>
        _labels.GetValueOrDefault(key)?.Resolve(locale, LocalizedText.Fallback).Text;
}
