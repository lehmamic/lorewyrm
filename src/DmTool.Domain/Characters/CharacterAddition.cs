using DmTool.Domain.Compendium;
using NodaTime;

namespace DmTool.Domain.Characters;

public sealed record CharacterAddition(
    CharacterAdditionId Id, CompendiumEntryId EntryId, string? Role, string? Note, bool IsFromGameMaster, Instant AddedAt)
{
    internal CharacterAddition WithEntryReferences(EntryReferenceMap map) =>
        this with { EntryId = map.Entry($"additions.{Id.Value}.entry", EntryId) };
}
