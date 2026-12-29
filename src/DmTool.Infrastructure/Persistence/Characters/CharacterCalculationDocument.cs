using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using MongoDB.Bson.Serialization.Attributes;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Characters;

internal sealed record CharacterCalculationDocument(
    string PluginVersion,
    Instant CalculatedAt,
    string Stats,
    Dictionary<string, string> Rolls,
    Dictionary<string, string>? ContentPacks = null,
    Dictionary<string, string>? UsedEntries = null,
    [property: BsonIgnoreIfNull] Dictionary<string, string>? CompletedEntries = null)
{
    public static CharacterCalculationDocument From(CharacterCalculation calculation) =>
        new(
            calculation.PluginVersion,
            calculation.CalculatedAt,
            calculation.Stats,
            calculation.Rolls.ToDictionary(StringComparer.Ordinal),
            calculation.ContentPacks?.ToDictionary(pack => pack.Key.Value, pack => pack.Value, StringComparer.Ordinal),
            calculation.UsedEntries?.ToDictionary(entry => entry.Key.Value, entry => entry.Value.PackId.Value, StringComparer.Ordinal),
            CompletedOf(calculation));

    public CharacterCalculation ToCalculation() =>
        new(
            PluginVersion,
            CalculatedAt,
            Stats,
            Rolls,
            ContentPacks?.ToDictionary(pack => ContentPackId.From(pack.Key), pack => pack.Value),
            UsedEntries?.ToDictionary(entry => CompendiumEntryId.From(entry.Key), entry => new UsedEntry(ContentPackId.From(entry.Value), CompletedBy(entry.Key))));

    private static Dictionary<string, string>? CompletedOf(CharacterCalculation calculation)
    {
        var completed = (calculation.UsedEntries ?? new Dictionary<CompendiumEntryId, UsedEntry>())
            .Where(entry => entry.Value.CompletedBy is not null)
            .ToDictionary(entry => entry.Key.Value, entry => entry.Value.CompletedBy!.Value.Value, StringComparer.Ordinal);
        return completed.Count == 0 ? null : completed;
    }

    private ContentPackId? CompletedBy(string entryId) =>
        CompletedEntries?.GetValueOrDefault(entryId) is { } pack ? ContentPackId.From(pack) : null;
}
