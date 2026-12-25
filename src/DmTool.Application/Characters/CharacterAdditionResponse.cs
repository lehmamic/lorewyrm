using NodaTime;

namespace DmTool.Application.Characters;

public sealed record CharacterAdditionResponse(
    string EntryId, string? Role, string? Note, bool IsFromGameMaster, Instant AddedAt);
