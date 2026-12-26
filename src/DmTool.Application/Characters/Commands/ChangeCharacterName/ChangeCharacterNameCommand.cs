using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Commands.ChangeCharacterName;

public sealed record ChangeCharacterNameCommand(CharacterId CharacterId, string Name) : ICommand<CharacterResponse>;
