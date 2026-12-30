using Mediator;

namespace DmTool.Application.Characters.Commands.StartOwnCharacter;

public sealed record StartOwnCharacterCommand(string RuleSystemId, int StartLevel = 1) : ICommand<CharacterResponse>;
