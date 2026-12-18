using Mediator;

namespace DmTool.Application.Characters.Commands.StartOwnCharacter;

public sealed record StartOwnCharacterCommand(string RuleSystemId) : ICommand<CharacterResponse>;
