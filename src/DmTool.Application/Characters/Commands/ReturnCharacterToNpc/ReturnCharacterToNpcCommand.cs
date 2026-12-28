using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Commands.ReturnCharacterToNpc;

public sealed record ReturnCharacterToNpcCommand(CharacterId CharacterId) : ICommand<CharacterResponse>;
