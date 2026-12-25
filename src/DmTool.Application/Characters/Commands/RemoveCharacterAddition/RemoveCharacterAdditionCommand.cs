using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Commands.RemoveCharacterAddition;

public sealed record RemoveCharacterAdditionCommand(CharacterId CharacterId, string EntryId)
    : ICommand<CharacterResponse>;
