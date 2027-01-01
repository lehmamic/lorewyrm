using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Exceptions;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Characters;

namespace DmTool.Application.Characters;

internal static class CharacterPlay
{
    public const string Property = "play";
    public const string Inventory = "inventory";
    public const string InventoryOrder = "inventoryOrder";
    public const string Crafting = "crafting";
    public const string Holding = "holding";
    public const string Overrides = "overrides";
    public const string Notes = "notes";
    public const string NoteGroups = "noteGroups";

    // Leaves the rest of Character.PlayMaxLength to hit points, inventory and the other play values
    public const int NotesMaxStoredLength = 70_000;

    private const string Conditions = "conditions";
    private const string Entry = "entry";
    private const string Equipped = "equipped";

    public static JsonObject Read(string? play) =>
        play is null ? [] : JsonNode.Parse(play)!.AsObject();

    public static string? WithoutNotes(string? play)
    {
        if (play is null)
        {
            return null;
        }

        var shown = Read(play);
        shown.Remove(Notes);
        shown.Remove(NoteGroups);
        return shown.ToJsonString();
    }

    public static JsonObject Patch(string? play, string patch)
    {
        if (patch.Length > Character.PlayMaxLength)
        {
            throw new InvalidInputException("The change of the play values is too large.");
        }

        var current = Read(play);
        var notesBefore = StoredNotesLength(current);
        var merged = Merge(current, ParsePatch(patch));
        var errors = RulePluginSchemas.Errors(
            RulePluginSchemas.CharacterPlay, JsonSerializer.SerializeToElement(merged));
        if (errors.Count > 0)
        {
            throw new InvalidInputException($"The play values are not valid: {string.Join("; ", errors)}.");
        }

        var notes = StoredNotesLength(merged);
        return notes <= NotesMaxStoredLength || notes <= notesBefore
            ? merged
            : throw new InvalidInputException(
                $"The notes and note groups together are too long: they are stored as {notes} of at most "
                + $"{NotesMaxStoredLength} characters, and one outside plain ASCII counts six times. Shorten a group.");
    }

    public static int StoredNotesLength(JsonObject play) =>
        (play[Notes]?.ToJsonString().Length ?? 0) + (play[NoteGroups]?.ToJsonString().Length ?? 0);

    // A migrate that knows no note groups must not lose their texts, one that renames or merges them must not double them
    public static void KeepDroppedNoteGroups(JsonObject before, JsonObject after)
    {
        if (before[NoteGroups] is not JsonObject groups)
        {
            return;
        }

        var migrated = after[NoteGroups] as JsonObject;
        var dropped = groups
            .Select(group => (group.Key, Text: group.Value!.GetValue<string>()))
            .Where(group => !string.IsNullOrWhiteSpace(group.Text)
                            && string.IsNullOrWhiteSpace(migrated?[group.Key]?.GetValue<string>())
                            && !HasMoved(group.Text, before, after))
            .ToArray();
        if (dropped.Length == 0)
        {
            return;
        }

        if (migrated is null)
        {
            after[NoteGroups] = migrated = [];
        }

        foreach (var (id, text) in dropped)
        {
            migrated[id] = text;
        }
    }

    public static void KeepDroppedInventoryOrder(JsonObject before, JsonObject after) =>
        KeepDropped(InventoryOrder, before, after);

    public static void KeepDroppedCrafting(JsonObject before, JsonObject after) => KeepDropped(Crafting, before, after);

    public static void KeepDroppedHolding(JsonObject before, JsonObject after) => KeepDropped(Holding, before, after);

    public static string AddTo(string state, string? play)
    {
        if (play is null)
        {
            return state;
        }

        var character = JsonNode.Parse(state)!.AsObject();
        character[Property] = Read(play);
        return character.ToJsonString();
    }

    public static bool HasOwnInventory(Character character) => Read(character.Play)[Inventory] is JsonObject;

    public static JsonObject? InventoryOf(Character character) =>
        Read(character.Play)[Inventory] as JsonObject ?? CalculatedInventoryOf(character);

    public static JsonObject? CalculatedInventoryOf(Character character) =>
        character.Calculation is { } calculation
            ? JsonNode.Parse(calculation.Stats)![Inventory] as JsonObject
            : null;

    public static IEnumerable<string> EntriesOf(JsonObject? inventory) =>
        (inventory ?? [])
            .Select(item => item.Value?[Entry]?.GetValue<string>())
            .OfType<string>();

    public static IEnumerable<string> ReferencesOf(JsonObject play) =>
        EntriesOf(play[Inventory] as JsonObject)
            .Concat((play[Inventory] as JsonObject ?? [])
                .Select(item => (string?)item.Value?[Play.ItemContents.Holding])
                .OfType<string>())
            .Concat((play[Conditions] as JsonObject ?? []).Select(condition => condition.Key))
            .Concat(EntriesOf(play[Crafting] as JsonObject))
            .Concat(EntriesOf(play[Holding]?["facilities"] as JsonObject));

    public static bool ChangesCalculation(JsonObject before, JsonObject after) =>
        !JsonNode.DeepEquals(before[Inventory], after[Inventory]) || ChangesOverrides(before, after);

    public static bool NeedsCalculation(
        JsonObject before, JsonObject after, params IReadOnlyCollection<JsonObject?> knownInventories)
    {
        if (ChangesOverrides(before, after))
        {
            return true;
        }

        if (after[Inventory] is not JsonObject inventory)
        {
            return before[Inventory] is not null;
        }

        return inventory.Any(item => !knownInventories.Any(known => IsSameItem(known?[item.Key], item.Value)));
    }

    private static void KeepDropped(string property, JsonObject before, JsonObject after)
    {
        if (before[property] is { } value && !after.ContainsKey(property))
        {
            after[property] = value.DeepClone();
        }
    }

    // Moved: a note has the text now and did not have it before, so words another note already had do not count
    private static bool HasMoved(string text, JsonObject before, JsonObject after)
    {
        var had = NoteTexts(before)
            .Where(note => note.Text.Contains(text, StringComparison.Ordinal))
            .Select(note => note.Group)
            .ToHashSet();
        return NoteTexts(after)
            .Any(note => !had.Contains(note.Group) && note.Text.Contains(text, StringComparison.Ordinal));
    }

    private static IEnumerable<(string? Group, string Text)> NoteTexts(JsonObject play)
    {
        var groups = (play[NoteGroups] as JsonObject ?? [])
            .Select(group => (Group: (string?)group.Key, Text: group.Value!.GetValue<string>()));
        return play[Notes] is { } notes ? groups.Append((null, notes.GetValue<string>())) : groups;
    }

    private static bool IsSameItem(JsonNode? known, JsonNode? item) =>
        JsonNode.DeepEquals(known?[Entry], item?[Entry])
        && JsonNode.DeepEquals(known?[Equipped], item?[Equipped])
        && ItemStates.On(known).SetEquals(ItemStates.On(item));

    private static bool ChangesOverrides(JsonObject before, JsonObject after) =>
        !JsonNode.DeepEquals(before[Overrides] ?? new JsonObject(), after[Overrides] ?? new JsonObject());

    private static JsonObject Merge(JsonObject target, JsonObject patch)
    {
        foreach (var (key, value) in patch)
        {
            if (value is null)
            {
                target.Remove(key);
            }
            else if (value is JsonObject nested)
            {
                target[key] = Merge(target[key]?.DeepClone() as JsonObject ?? [], nested);
            }
            else
            {
                target[key] = value.DeepClone();
            }
        }

        return target;
    }

    private static JsonObject ParsePatch(string patch)
    {
        try
        {
            return JsonNode.Parse(patch) as JsonObject
                   ?? throw new InvalidInputException("A change of the play values is an object.");
        }
        catch (JsonException exception)
        {
            throw new InvalidInputException($"The change of the play values is no valid JSON ({exception.Message}).");
        }
    }
}
