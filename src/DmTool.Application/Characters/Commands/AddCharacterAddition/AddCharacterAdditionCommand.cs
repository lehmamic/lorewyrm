using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Commands.AddCharacterAddition;

public sealed record AddCharacterAdditionCommand(CharacterId CharacterId, string KindId, string EntryId, string? Note)
    : ICommand<CharacterResponse>;
