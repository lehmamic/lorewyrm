using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;

namespace DmTool.Application.RulePlugins;

internal static class EncounterDifficultyCalculation
{
    public static async Task<EncounterDifficultyResponse> RateAsync(
        this IRuleEngine engine,
        Campaign campaign,
        RulePlugin? plugin,
        IEnumerable<int> partyLevels,
        IEnumerable<JsonObject> opponents,
        string locale,
        CancellationToken cancellationToken)
    {
        var request = new JsonObject
        {
            ["party"] = new JsonArray([.. partyLevels.Select(level => (JsonNode)new JsonObject { ["level"] = level })]),
            ["opponents"] = new JsonArray([.. opponents]),
        };
        var result = await engine.InvokeAsync(
            campaign,
            plugin,
            PluginOperation.Difficulty,
            (RulePluginSchemas.DifficultyRequest, JsonSerializer.SerializeToElement(request)),
            RulePluginSchemas.DifficultyResult,
            0,
            locale,
            cancellationToken);

        return EncounterDifficultyReader.Read(result.Result);
    }

    public static JsonObject ToOpponent(this CompendiumEntry entry, int quantity)
    {
        var node = new JsonObject { ["entry"] = entry.Id.Value };
        if (entry.Rules.Data is { } data)
        {
            node["data"] = JsonNode.Parse(data);
        }

        node["quantity"] = quantity;
        return node;
    }

    public static JsonObject ToOpponent(string data, int quantity) =>
        new() { ["data"] = JsonNode.Parse(data), ["quantity"] = quantity };
}
