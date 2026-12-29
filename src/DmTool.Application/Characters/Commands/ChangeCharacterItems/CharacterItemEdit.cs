namespace DmTool.Application.Characters.Commands.ChangeCharacterItems;

// What is null stays, an empty note removes the note
public sealed record CharacterItemEdit(
    string ItemId,
    int? Quantity = null,
    bool? IsEquipped = null,
    string? Note = null,
    IReadOnlyDictionary<string, bool>? States = null);
