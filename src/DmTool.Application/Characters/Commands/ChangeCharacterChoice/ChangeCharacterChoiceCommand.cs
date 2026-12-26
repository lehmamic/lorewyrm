using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Commands.ChangeCharacterChoice;

public sealed record ChangeCharacterChoiceCommand(
    CharacterId CharacterId, IReadOnlyList<ChoiceSelectionChange> Changes, string Locale)
    : ICommand<CharacterResponse>, ICharacterMessage;
