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
    public const string Overrides = "overrides";

    private const string Conditions = "conditions";
    private const string Entry = "entry";
    private const string Equipped = "equipped";

    public static JsonObject Read(string? play) =>
        play is null ? [] : JsonNode.Parse(play)!.AsObject();

    public static JsonObject Patch(string? play, string patch)
    {
        if (patch.Length > Character.PlayMaxLength)
        {
            throw new InvalidInputException("The change of the play values is too large.");
        }

        var merged = Merge(Read(play), ParsePatch(patch));
        var errors = RulePluginSchemas.Errors(
            RulePluginSchemas.CharacterPlay, JsonSerializer.SerializeToElement(merged));
        return errors.Count == 0
            ? merged
            : throw new InvalidInputException($"The play values are not valid: {string.Join("; ", errors)}.");
    }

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

    public static JsonObject? InventoryOf(Character character) =>
        Read(character.Play)[Inventory] as JsonObject
        ?? (character.Calculation is { } calculation
            ? JsonNode.Parse(calculation.Stats)![Inventory] as JsonObject
            : null);

    public static IEnumerable<string> EntriesOf(JsonObject? inventory) =>
        (inventory ?? [])
            .Select(item => item.Value?[Entry]?.GetValue<string>())
            .OfType<string>();

    public static IEnumerable<string> ReferencesOf(JsonObject play) =>
        EntriesOf(play[Inventory] as JsonObject)
            .Concat((play[Conditions] as JsonObject ?? []).Select(condition => condition.Key));

    public static bool ChangesCalculation(JsonObject before, JsonObject after) =>
        !JsonNode.DeepEquals(before[Inventory], after[Inventory]) || ChangesOverrides(before, after);

    public static bool NeedsCalculation(JsonObject before, JsonObject after, JsonObject? knownInventory)
    {
        if (ChangesOverrides(before, after))
        {
            return true;
        }

        if (after[Inventory] is not JsonObject inventory)
        {
            return before[Inventory] is not null;
        }

        return inventory.Any(item =>
        {
            var known = knownInventory?[item.Key];
            return !JsonNode.DeepEquals(known?[Entry], item.Value?[Entry])
                   || !JsonNode.DeepEquals(known?[Equipped], item.Value?[Equipped]);
        });
    }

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
