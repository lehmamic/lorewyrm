using System.ComponentModel;
using DmTool.Application.Characters.Commands.ChangeCharacterItems;
using DmTool.Application.Characters.Commands.ChangeCharacterPlayValues;
using DmTool.Application.Characters.Play;
using DmTool.Application.Characters.Queries.GetCharacterPlay;
using DmTool.Domain.Characters;
using Mediator;
using ModelContextProtocol.Server;

namespace DmTool.Server.Mcp;

[McpServerToolType]
public sealed class CharacterPlayTools(IMediator mediator)
{
    private const string CharacterIdText = "The id of the character (a UUID), from list_my_characters or list_campaign_characters.";
    private const string ItemIdText = "The id of the carried item, from items of get_character_play.";
    private const string LocaleText = "Language of the texts, en or de.";
    private const string OutOfDateText =
        " isOutOfDate true means the calculated values are from before the latest change; get_character_play after a "
        + "minute tries to calculate them again.";

    [McpServerTool(Name = "get_character_play", ReadOnly = true)]
    [Description(
        "Shows what is used of a finished character while playing: items (isEquipped is null if it cannot be equipped), "
        + "resources such as hit points, the values a player tracks, conditions, notes, the main calculated values and the "
        + "attacks. Much shorter than get_character. Notes and noteGroups are null for the character of another player. "
        + "isOutOfDate true means the calculated values are from before the latest change; reading again after a minute "
        + "tries to calculate them again.")]
    public async Task<CharacterPlayResponse> GetCharacterPlay(
        [Description(CharacterIdText)] Guid characterId,
        [Description(LocaleText)] string? locale = "en",
        CancellationToken cancellationToken = default) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new GetCharacterPlayQuery(CharacterId.From(characterId), locale ?? "en"), cancellationToken));

    [McpServerTool(Name = "add_character_item")]
    [Description(
        "Adds an item to the inventory of a finished character: either an entry of the compendium by entryId, or a thing of "
        + "the player's own by name. An entry already carried without a note gets a higher quantity. Answers with what changed, "
        + "also in the calculated values and attacks." + OutOfDateText)]
    public async Task<CharacterItemsChangeResponse> AddCharacterItem(
        [Description(CharacterIdText)] Guid characterId,
        [Description("The id of the item entry, from search_compendium (use the campaign of the character). Leave it out for an own item.")]
        string? entryId = null,
        [Description("The name of an own item, only without entryId.")] string? name = null,
        [Description("How many of it, at least 1.")] int quantity = 1,
        [Description("True to equip or wear it at once. Refused for items that cannot be equipped.")] bool? isEquipped = null,
        [Description("A short note on this item.")] string? note = null,
        [Description(LocaleText)] string? locale = "en",
        CancellationToken cancellationToken = default) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new ChangeCharacterItemsCommand(
                CharacterId.From(characterId),
                Add: new CharacterItemAddition(entryId, name, quantity, isEquipped, note),
                Locale: locale ?? "en"),
            cancellationToken));

    [McpServerTool(Name = "change_character_item")]
    [Description(
        "Changes one carried item: quantity, equipped, note or the states it offers. What is left out stays. Read "
        + "get_character_play first for the item and its note. Equipping takes off what is in the same place. Answers with what "
        + "changed, also in the calculated values such as armor class and attacks." + OutOfDateText)]
    public async Task<CharacterItemsChangeResponse> ChangeCharacterItem(
        [Description(CharacterIdText)] Guid characterId,
        [Description(ItemIdText)] string itemId,
        [Description("The new quantity, at least 1. Use remove_character_item to have none.")] int? quantity = null,
        [Description("True to equip, false to take off.")] bool? isEquipped = null,
        [Description("The new note, an empty text removes it.")] string? note = null,
        [Description("States of the item to switch, {state id: true or false}, ids from states of the item.")]
        Dictionary<string, bool>? states = null,
        [Description(LocaleText)] string? locale = "en",
        CancellationToken cancellationToken = default) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new ChangeCharacterItemsCommand(
                CharacterId.From(characterId),
                Change: new CharacterItemEdit(itemId, quantity, isEquipped, note, states),
                Locale: locale ?? "en"),
            cancellationToken));

    [McpServerTool(Name = "remove_character_item", Destructive = true)]
    [Description("Removes one carried item with all pieces of it from the inventory of a character." + OutOfDateText)]
    public async Task<CharacterItemsChangeResponse> RemoveCharacterItem(
        [Description(CharacterIdText)] Guid characterId,
        [Description(ItemIdText)] string itemId,
        [Description(LocaleText)] string? locale = "en",
        CancellationToken cancellationToken = default) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new ChangeCharacterItemsCommand(CharacterId.From(characterId), Remove: itemId, Locale: locale ?? "en"),
            cancellationToken));

    [McpServerTool(Name = "change_character_play")]
    [Description(
        "Changes what a player tracks of a finished character: what remains of resources such as hit points, tracked values such "
        + "as coins or temporary hit points, conditions and notes. Only what is sent changes. Read get_character_play first "
        + "for the keys. Calculated values cannot be overridden here. NEVER invent a roll for damage or healing: take the "
        + "numbers the person names.")]
    public async Task<CharacterPlayValuesChangeResponse> ChangeCharacterPlay(
        [Description(CharacterIdText)] Guid characterId,
        [Description("How much remains of resources, {key: number} from 0 to the maximum, keys from resources.")]
        Dictionary<string, int>? resources = null,
        [Description("Tracked values, {key: number}, keys from values; null removes the value.")]
        Dictionary<string, int?>? values = null,
        [Description(
            "Conditions, {entry id: level}: 1 for a condition without levels, 0 removes it. Ids from search_compendium.")]
        Dictionary<string, int>? conditions = null,
        [Description("The whole text of the notes, it replaces the former one. An empty text clears it.")] string? notes = null,
        [Description("Note groups of the sheet, {group id: whole text}, ids from noteGroups.")]
        Dictionary<string, string>? noteGroups = null,
        [Description(LocaleText)] string? locale = "en",
        CancellationToken cancellationToken = default) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new ChangeCharacterPlayValuesCommand(
                CharacterId.From(characterId), resources, values, conditions, notes, noteGroups, locale ?? "en"),
            cancellationToken));
}
