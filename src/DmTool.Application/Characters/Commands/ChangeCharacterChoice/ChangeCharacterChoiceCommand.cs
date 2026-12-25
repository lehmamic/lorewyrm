using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Commands.ChangeCharacterChoice;

public sealed record ChangeCharacterChoiceCommand(CharacterId CharacterId, string Key, string Selection, string Locale)
    : ICommand<CharacterResponse>, ICharacterMessage;
