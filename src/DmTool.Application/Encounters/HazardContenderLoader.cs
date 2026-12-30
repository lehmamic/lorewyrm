using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Characters;
using DmTool.Application.Compendium;
using DmTool.Application.Exceptions;
using DmTool.Application.Logging;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.Encounters;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.Sessions;
using Microsoft.Extensions.Logging;

namespace DmTool.Application.Encounters;

public sealed partial class HazardContenderLoader(
    RulePluginSelection plugins,
    CharacterRuleEngine engine,
    OpponentLoader opponentLoader,
    EntryReplacementCatalog replacements,
    ILogger<HazardContenderLoader> logger)
{
    // The party are the characters who face the hazards, the rule system may read their levels.
    internal async Task<IReadOnlyList<Contender>> LoadAsync(
        Campaign campaign,
        IReadOnlyList<EncounterHazard> hazards,
        IReadOnlyList<Character> party,
        string locale,
        CancellationToken cancellationToken)
    {
        if (hazards.Count == 0)
        {
            return [];
        }

        var (plugin, _) = await plugins.ResolveForAsync(campaign, cancellationToken);
        var definition = plugin is null ? null : HazardDefinition.Find(plugin.Pack);
        var entries = (await opponentLoader.LoadEntriesAsync(
            campaign, [.. hazards.Select(hazard => hazard.EntryId).Distinct()], cancellationToken)).Usable;
        var renamed = await replacements.LoadAsync(campaign.RuleSystemId, plugin: null, cancellationToken);
        int[] levels = [.. party.Select(character => CharacterState.LevelOf(character.State))];
        var contenders = new List<Contender>(hazards.Count);

        foreach (var hazard in hazards)
        {
            var maximum = definition?.HitPoints is not null && entries.GetValueOrDefault(hazard.EntryId) is { } entry
                ? await ReadHitPointsAsync(campaign, plugin!, definition, hazard, entry, levels, locale, cancellationToken)
                : null;
            contenders.Add(Contender.Of(hazard, new FighterValues(null, maximum), renamed));
        }

        return contenders;
    }

    private async Task<int?> ReadHitPointsAsync(
        Campaign campaign,
        RulePlugin plugin,
        HazardDefinition definition,
        EncounterHazard hazard,
        EntryReading entry,
        int[] levels,
        string locale,
        CancellationToken cancellationToken)
    {
        var data = entry.Rules.Data is { } own ? JsonElement.Parse(own) : (JsonElement?)null;
        if (definition.EntryTypes.Contains(entry.Type, StringComparer.Ordinal))
        {
            try
            {
                var session = await engine.OpenForCampaignAsync(campaign, plugin, cancellationToken);
                var answer = (await session.InvokeAsync(
                    PluginOperation.Hazard,
                    (RulePluginSchemas.HazardRequest, Request(hazard, entry, levels, locale)),
                    RulePluginSchemas.HazardAnswer,
                    seed: 0,
                    locale,
                    cancellationToken)).Result;
                data = answer.TryGetProperty("data", out var settled) ? settled : data;
            }
            catch (Exception exception) when (exception is RuleEngineException or InvalidInputException)
            {
                LogNotSettled(logger, exception, hazard.Name);
            }
        }

        return data is { } values ? definition.ReadHitPoints(values, Fighter.MaxHitPoints) : null;
    }

    private static JsonElement Request(EncounterHazard hazard, EntryReading entry, int[] levels, string locale)
    {
        var request = new JsonObject
        {
            ["entry"] = entry.Id.Value,
            ["name"] = entry.NameIn(locale),
            ["type"] = entry.Type,
            ["party"] = new JsonArray(
                [.. levels.Select(level => (JsonNode)new JsonObject { ["level"] = level })]),
        };
        if (entry.Description?.Resolve(locale, entry.OriginalLanguage).Text is { } description)
        {
            request["description"] = description;
        }

        if (entry.Rules.Data is { } data)
        {
            request["data"] = JsonNode.Parse(data);
        }

        if (entry.Rules.Rolls is { } rolls)
        {
            request["rolls"] = JsonNode.Parse(rolls);
        }

        if (hazard.Level is { } chosen)
        {
            request["level"] = chosen;
        }

        return JsonSerializer.SerializeToElement(request);
    }

    [LoggerMessage(Level = LogLevel.Warning, Message = "The rule system could not settle the hazard '{Name}', its entry counts.")]
    private static partial void LogNotSettled(ILogger logger, Exception exception, [PrivateContent] string name);
}
