using System.Text.Json;
using DmTool.Domain.Compendium;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Compendium.Migration;

internal sealed record EntryState(
    string Id,
    string PackId,
    SortedDictionary<string, string> MainName,
    IReadOnlyList<string> Untranslated,
    string ContentHash,
    long? RemovedAt,
    IReadOnlyList<string> CountedSources)
{
    public static long? Milliseconds(Instant? instant) => instant?.ToUnixTimeMilliseconds();

    public static IReadOnlyList<string> Counted(IEnumerable<string> sources) =>
        [.. sources.Distinct(StringComparer.Ordinal).Order(StringComparer.Ordinal)];

    public static SortedDictionary<string, string> NameOf(LocalizedText name) => EntryAnswer.Texts(name)!;

    public string ToComparable() => JsonSerializer.Serialize(this);
}
