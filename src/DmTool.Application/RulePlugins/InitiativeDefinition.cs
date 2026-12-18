using System.Text.Json;
using DmTool.Domain.Sessions;

namespace DmTool.Application.RulePlugins;

internal sealed record InitiativeDefinition(string Value, string? HitPoints)
{
    public static InitiativeDefinition? Find(string pack)
    {
        using var document = JsonDocument.Parse(pack);
        return document.RootElement.TryGetProperty("initiative", out var initiative)
            ? new InitiativeDefinition(
                initiative.GetProperty("value").GetString()!,
                initiative.TryGetProperty("hitPoints", out var hitPoints) ? hitPoints.GetString() : null)
            : null;
    }

    public FighterValues ReadStatblock(JsonElement view)
    {
        var values = view.GetProperty("values");
        return new FighterValues(Integer(values, Value), HitPoints is null ? null : Integer(values, HitPoints));
    }

    public FighterValues ReadCharacter(string stats)
    {
        using var document = JsonDocument.Parse(stats);
        return new FighterValues(Integer(document.RootElement.GetProperty("values"), Value), null);
    }

    private static int? Integer(JsonElement values, string key) =>
        values.TryGetProperty(key, out var value) && value.TryGetInt32(out var number) ? number : null;
}
