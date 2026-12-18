using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Commands.ChangeCharacterStatus;

public sealed record ChangeCharacterStatusCommand(CharacterId CharacterId, CharacterStatus Status) : ICommand<CharacterResponse>;
