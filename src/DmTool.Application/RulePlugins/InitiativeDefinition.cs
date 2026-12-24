using System.Text.Json;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.Sessions;

namespace DmTool.Application.RulePlugins;

internal sealed record InitiativeDefinition(string Value, string? HitPoints, string? Roll)
{
    public static InitiativeDefinition? Find(string pack)
    {
        using var document = JsonDocument.Parse(pack);
        return document.RootElement.TryGetProperty("initiative", out var initiative)
            ? new InitiativeDefinition(
                initiative.GetProperty("value").GetString()!,
                initiative.TryGetProperty("hitPoints", out var hitPoints) ? hitPoints.GetString() : null,
                initiative.TryGetProperty("roll", out var roll) ? roll.GetString() : null)
            : null;
    }

    public FighterValues ReadStatblock(JsonElement view)
    {
        var values = view.GetProperty("values");
        return new FighterValues(Integer(values, Value), HitPoints is null ? null : Integer(values, HitPoints));
    }

    public FighterValues ReadCharacter(CharacterCalculation calculation)
    {
        using var document = JsonDocument.Parse(calculation.Stats);
        return new FighterValues(Integer(document.RootElement.GetProperty("values"), Value), null, DiceOf(calculation));
    }

    private string? DiceOf(CharacterCalculation calculation)
    {
        if (Roll is null || !calculation.Rolls.TryGetValue(LocalizedText.Fallback, out var rolls))
        {
            return null;
        }

        using var document = JsonDocument.Parse(rolls);
        return document.RootElement.EnumerateArray()
            .Where(roll => roll.GetProperty("id").GetString() == Roll)
            .Select(roll => roll.TryGetProperty("dice", out var dice) ? dice.GetString() : null)
            .FirstOrDefault();
    }

    private static int? Integer(JsonElement values, string key) =>
        values.TryGetProperty(key, out var value) && value.TryGetInt32(out var number) ? number : null;
}
