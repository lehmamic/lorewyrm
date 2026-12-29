namespace DmTool.Application.Characters.Commands.ChangeCharacterItems;

// Either EntryId of an entry that the inventory offers or Name of an item of the player
public sealed record CharacterItemAddition(
    string? EntryId = null, string? Name = null, int Quantity = 1, bool? IsEquipped = null, string? Note = null);
