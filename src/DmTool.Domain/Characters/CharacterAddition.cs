using DmTool.Domain.Compendium;
using NodaTime;

namespace DmTool.Domain.Characters;

public sealed record CharacterAddition(
    CompendiumEntryId EntryId, string? Role, string? Note, bool IsFromGameMaster, Instant AddedAt);
