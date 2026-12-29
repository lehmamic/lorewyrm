namespace DmTool.Application.Characters.Play;

public sealed record CharacterPlayValuesChangeResponse(Guid CharacterId, IReadOnlyList<PlayChangeResponse> Changed);
