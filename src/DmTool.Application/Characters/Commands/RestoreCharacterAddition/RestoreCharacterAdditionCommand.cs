using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Commands.RestoreCharacterAddition;

public sealed record RestoreCharacterAdditionCommand(CharacterId CharacterId, string EntryId)
    : ICommand<CharacterResponse>;
