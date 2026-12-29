using DmTool.Application.Characters.Play;
using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Commands.ChangeCharacterItems;

// Exactly one of Add, Change and Remove, which is the id of a carried item
public sealed record ChangeCharacterItemsCommand(
    CharacterId CharacterId,
    CharacterItemAddition? Add = null,
    CharacterItemEdit? Change = null,
    string? Remove = null,
    string Locale = "en")
    : ICommand<CharacterItemsChangeResponse>, ICharacterMessage;
