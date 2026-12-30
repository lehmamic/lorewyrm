using DmTool.Domain.Compendium;
using DmTool.Domain.Encounters;

namespace DmTool.Domain.Sessions;

// The group key is the only place a fight keeps which hazard a fighter is.
internal static class HazardGroupKey
{
    private const string Prefix = "hazard";

    public static string Of(HazardId hazardId, CompendiumEntryId entryId) => $"{Prefix}:{hazardId.Value:N}:{entryId}";

    public static (HazardId HazardId, CompendiumEntryId EntryId)? Read(string groupKey) =>
        groupKey.Split(':', 3) is [Prefix, var hazard, var entry]
        && Guid.TryParseExact(hazard, "N", out var hazardId)
        && CompendiumEntryId.TryFrom(entry, out var entryId)
            ? (HazardId.From(hazardId), entryId)
            : null;
}
