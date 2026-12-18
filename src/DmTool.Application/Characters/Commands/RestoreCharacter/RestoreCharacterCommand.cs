using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Commands.RestoreCharacter;

public sealed record RestoreCharacterCommand(CharacterId CharacterId) : ICommand<CharacterResponse>;
