using System.Text.Json;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;
using NodaTime;

namespace DmTool.Domain.Characters;

public sealed record CharacterCalculation(
    string PluginVersion,
    Instant CalculatedAt,
    string Stats,
    IReadOnlyDictionary<string, string> Rolls,
    IReadOnlyDictionary<ContentPackId, string>? ContentPacks = null,
    IReadOnlyDictionary<CompendiumEntryId, UsedEntry>? UsedEntries = null)
{
    public const string MissingPackVersion = "";

    public bool IsMarkedOutdated => ContentPacks is null;

    // Where this is false, no installed pack changes the answer of IsOutdated
    public bool DependsOnPacks(RulePlugin plugin) =>
        PluginVersion == plugin.Manifest.Version.Value && !IsMarkedOutdated;

    public bool IsOutdated(RulePlugin plugin, IReadOnlyCollection<ContentPack> installedPacks) =>
        PluginVersion != plugin.Manifest.Version.Value
        || (plugin.Manifest.Version.IsDevelopment && CalculatedAt < plugin.InstalledAt)
        || IsMarkedOutdated
        || UsedEntries is null
        || ContentPacks.Any(used => IsOutdated(used.Value, installedPacks.FirstOrDefault(pack => pack.Id == used.Key)))
        || installedPacks.Any(pack => pack.SystemId == plugin.Manifest.SystemId && pack.Retirement?.ChangedAt > CalculatedAt);

    public bool UsesOtherLayersThan(IEnumerable<CompendiumEntry> entries, SourceAccess access) =>
        UsedEntries is { } used
        && entries.Any(entry => used.TryGetValue(entry.Id, out var usedEntry) && entry.IsShownDifferently(usedEntry, access));

    public CharacterCalculation AsOutdated() => this with { ContentPacks = null };

    internal CharacterCalculation WithEntryReferences(EntryReferenceMap map)
    {
        var stats = map("calculation.stats", EntryReferenceForm.Json, Stats);
        var rolls = Rolls.ToDictionary(
            roll => roll.Key,
            roll => map($"calculation.rolls.{roll.Key}", EntryReferenceForm.Json, roll.Value),
            StringComparer.Ordinal);
        var used = MapUsedEntries(map);

        return stats == Stats && used == UsedEntries && rolls.All(roll => Rolls[roll.Key] == roll.Value)
            ? this
            : this with { Stats = stats, Rolls = rolls, UsedEntries = used };
    }

    private IReadOnlyDictionary<CompendiumEntryId, UsedEntry>? MapUsedEntries(EntryReferenceMap map)
    {
        if (UsedEntries is null)
        {
            return null;
        }

        var before = JsonSerializer.Serialize(UsedEntries
            .OrderBy(used => used.Key.Value, StringComparer.Ordinal)
            .ToDictionary(used => used.Key.Value, used => PacksOf(used.Value), StringComparer.Ordinal));
        var after = map("calculation.usedEntries", EntryReferenceForm.Json, before);

        return after == before
            ? UsedEntries
            : JsonSerializer.Deserialize<Dictionary<string, string[]>>(after)!
                .ToDictionary(used => CompendiumEntryId.From(used.Key), used => ToUsedEntry(used.Value));
    }

    private static string[] PacksOf(UsedEntry used) =>
        used.CompletedBy is { } completedBy ? [used.PackId.Value, completedBy.Value] : [used.PackId.Value];

    private static UsedEntry ToUsedEntry(string[] packs) =>
        new(ContentPackId.From(packs[0]), packs.Length > 1 ? ContentPackId.From(packs[1]) : null);

    private bool IsOutdated(string usedVersion, ContentPack? installed) =>
        usedVersion != (installed?.Version ?? MissingPackVersion)
        || (installed is { IsDevelopment: true } && CalculatedAt < installed.ImportedAt);
}
