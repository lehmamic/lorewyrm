using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Commands.ChangeCharacterDetails;

public sealed record ChangeCharacterDetailsCommand(CharacterId CharacterId, IReadOnlyList<DetailChange> Changes)
    : ICommand<CharacterResponse>, ICharacterMessage;
