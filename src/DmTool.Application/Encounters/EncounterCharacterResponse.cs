using DmTool.Domain.Characters;

namespace DmTool.Application.Encounters;

public sealed record EncounterCharacterResponse(
    Guid CharacterId, string? Name, int Level, CharacterStatus Status, bool TakesPart);
