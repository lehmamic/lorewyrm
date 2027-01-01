using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Characters.Play;
using DmTool.Application.Exceptions;
using DmTool.Domain.Characters;

namespace DmTool.Application.Characters;

internal static class AdditionTerms
{
    private const string Values = "values";

    public static JsonElement Request(Character character, string kind, string entry)
    {
        var play = CharacterPlay.Read(character.Play);
        if (play[CharacterPlay.Inventory] is null && CharacterPlay.CalculatedInventoryOf(character) is { } calculated)
        {
            play[CharacterPlay.Inventory] = calculated.DeepClone();
        }

        var draft = CharacterPlay.AddTo(
            CharacterAdditions.AddTo(character.RequireFinishedState(), character.Additions), play.ToJsonString());
        return JsonSerializer.SerializeToElement(new JsonObject
        {
            ["character"] = JsonNode.Parse(draft),
            ["kind"] = kind,
            ["entries"] = new JsonArray(entry),
        });
    }

    public static bool Has(Character character, string entry) =>
        character.Additions.Any(addition => addition.EntryId.Value == entry)
        || (JsonNode.Parse(character.RequireFinishedState())!["entries"] as JsonArray ?? [])
        .Any(owned => (string?)owned?["id"] == entry);

    // The way the player chose from the answer of additionTerms for the one asked entry
    public static AdditionWay Choose(JsonElement answer, string entry, string? way)
    {
        if (!answer.GetProperty("offered").GetBoolean())
        {
            throw new InvalidInputException("The rule system does not offer this kind of entry to this character.");
        }

        if (!answer.TryGetProperty("entries", out var entries) || !entries.TryGetProperty(entry, out var terms))
        {
            throw new InvalidInputException($"The rule system does not offer '{entry}' to this character.");
        }

        if (terms.TryGetProperty("locked", out var locked))
        {
            throw new InvalidInputException($"'{entry}' is locked for this character: {locked.GetString()}");
        }

        AdditionWay[] ways = [.. terms.GetProperty("ways").EnumerateArray().Select(Read)];
        var named = string.Join(", ", ways.Select(one => $"'{one.Id}'"));
        if (way is null)
        {
            throw new InvalidInputException($"Choose how the character gets '{entry}': {named}.");
        }

        return ways.FirstOrDefault(one => one.Id == way)
               ?? throw new InvalidInputException($"'{entry}' has no way '{way}'. Choose one of {named}.");
    }

    // Takes what the outcome says from the play values and the inventory; an empty patch takes nothing
    public static JsonObject PlayPatch(
        Character character, IReadOnlyList<PluginCurrency> currencies, AdditionWay way, AdditionOutcome outcome)
    {
        var patch = new JsonObject();
        var play = CharacterPlay.Read(character.Play);
        var editor = new InventoryEditor(
            play[CharacterPlay.Inventory] as JsonObject,
            CharacterPlay.CalculatedInventoryOf(character),
            play[CharacterPlay.InventoryOrder] as JsonArray);
        if (way.Consumes is { } consumed)
        {
            var piece = editor.Inventory.ContainsKey(consumed)
                ? editor.Require(consumed)
                : throw new InvalidInputException(
                    $"The way '{way.Id}' uses up the item '{consumed}', which the character does not carry.");
            if (outcome.UsesItem && piece.Quantity > 1)
            {
                editor.SetQuantity(consumed, piece.Quantity - 1);
            }
            else if (outcome.UsesItem)
            {
                editor.Remove(consumed);
            }
        }

        if (way.Cost is { } cost)
        {
            var coins = Pay(character, play, currencies, way.Id, cost);
            if (outcome.PaysCost && coins.Count > 0)
            {
                patch[Values] = new JsonObject(
                    coins.Select(coin => KeyValuePair.Create(coin.Key, (JsonNode?)JsonValue.Create(coin.Value))));
            }
        }

        foreach (var (key, value) in editor.Patch())
        {
            patch[key] = value?.DeepClone();
        }

        return patch;
    }

    private static IReadOnlyDictionary<string, decimal> Pay(
        Character character, JsonObject play, IReadOnlyList<PluginCurrency> currencies, string way, AdditionCost cost)
    {
        var stats = character.Calculation is { } calculation
            ? JsonNode.Parse(calculation.Stats)?[Values] as JsonObject
            : null;
        decimal ValueOf(string key) =>
            (play[Values]?[key] ?? stats?[key]) is JsonValue value && value.TryGetValue<decimal>(out var number)
                ? number
                : 0;

        return CharacterPayment.Of(currencies, ValueOf, cost.Amount, cost.Currency) switch
        {
            null => throw new InvalidInputException(
                $"The way '{way}' costs '{cost.Currency}', which is no currency of the kind. "
                + "The rule plugin lists it in the currencies of the addition kind."),
            CharacterPayment.Missing missing => throw new InvalidInputException(
                $"The character cannot pay the way '{way}': {missing.Amount} of the smallest coin are missing."),
            CharacterPayment.Paid paid => paid.Coins,
            _ => throw new InvalidOperationException("A payment is paid or missing."),
        };
    }

    private static AdditionWay Read(JsonElement way) =>
        new(
            way.GetProperty("id").GetString()!,
            way.TryGetProperty("cost", out var cost)
                ? new AdditionCost(cost.GetProperty("amount").GetInt64(), cost.GetProperty("currency").GetString()!)
                : null,
            way.TryGetProperty("consumes", out var consumes) ? consumes.GetString() : null,
            way.TryGetProperty("roll", out var roll)
                ? new AdditionRoll(
                    roll.GetProperty("target").GetInt32(),
                    Loses(roll, "cost"),
                    Loses(roll, "item"))
                : null);

    private static bool Loses(JsonElement roll, string part) =>
        roll.GetProperty("loses").EnumerateArray().Any(lost => lost.GetString() == part);
}
