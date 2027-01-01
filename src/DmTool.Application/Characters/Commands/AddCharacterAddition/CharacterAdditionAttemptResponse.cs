namespace DmTool.Application.Characters.Commands.AddCharacterAddition;

// IsAdded is false when the roll of the way failed, the character then shows what it lost
public sealed record CharacterAdditionAttemptResponse(CharacterResponse Character, bool IsAdded);
