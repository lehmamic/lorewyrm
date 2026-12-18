using DmTool.Domain.Characters;
using DmTool.Domain.Users;
using Mediator;

namespace DmTool.Application.Characters.Commands.ChangeCharacterOwner;

public sealed record ChangeCharacterOwnerCommand(CharacterId CharacterId, UserId? OwnerId) : ICommand<CharacterResponse>;
