using DmTool.Application.Characters.Play;
using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Commands.ChangeCharacterPlayValues;

// Resources by what remains, values with null to remove, conditions by level with 0 to remove, empty text to clear
public sealed record ChangeCharacterPlayValuesCommand(
    CharacterId CharacterId,
    IReadOnlyDictionary<string, int>? Resources = null,
    IReadOnlyDictionary<string, int?>? Values = null,
    IReadOnlyDictionary<string, int>? Conditions = null,
    string? Notes = null,
    IReadOnlyDictionary<string, string>? NoteGroups = null,
    string Locale = "en")
    : ICommand<CharacterPlayValuesChangeResponse>, ICharacterMessage;
