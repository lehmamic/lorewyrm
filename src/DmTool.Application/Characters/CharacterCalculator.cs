using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Compendium;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;
using Microsoft.Extensions.Logging;
using NodaTime;

namespace DmTool.Application.Characters;

public sealed partial class CharacterCalculator(
    CharacterRuleEngine engine, IContentPackRepository packs, IClock clock, ILogger<CharacterCalculator> logger)
{
    public async Task<IReadOnlyCollection<string>> CalculateAsync(
        Character character, CharacterRuleSet ruleSet, SourceAccess access, CancellationToken cancellationToken)
    {
        if (ruleSet.Plugin is not { } plugin)
        {
            MarkFormerAsOutdated(character);
            return [];
        }

        var session = engine.Open((ruleSet.SystemId, ruleSet.Major), plugin, access);
        try
        {
            character.RecordCalculation(await ComputeAsync(
                CharacterAdditions.AddTo(character.RequireFinishedState(), character.Additions),
                character.Play,
                plugin,
                session,
                cancellationToken));
        }
        catch (RuleEngineException exception)
        {
            LogFailed(logger, exception, character.Id.Value, exception.PluginVersion);
            character.RecordFailedCalculation(clock.GetCurrentInstant());
        }

        return session.RequestedEntries;
    }

    // What the finished choices give without anything the player changed, null when the rules cannot say it
    internal async Task<JsonObject?> FindStartingInventoryAsync(
        Character character, CharacterRuleSession session, CancellationToken cancellationToken)
    {
        var play = CharacterPlay.Read(character.Play);
        play.Remove(CharacterPlay.Inventory);
        var finished = CharacterAdditions.AddTo(character.RequireFinishedState(), character.Additions);
        try
        {
            var stats = await DeriveStatsAsync(
                JsonNode.Parse(CharacterPlay.AddTo(finished, play.ToJsonString()))!, session, cancellationToken);
            return JsonNode.Parse(stats)![CharacterPlay.Inventory] as JsonObject ?? [];
        }
        catch (RuleEngineException exception)
        {
            LogFailed(logger, exception, character.Id.Value, exception.PluginVersion);
            return null;
        }
    }

    internal async Task<CharacterCalculation> ComputeAsync(
        string finishedState,
        string? play,
        RulePlugin plugin,
        CharacterRuleSession session,
        CancellationToken cancellationToken)
    {
        // An import saves the pack after its entries, so a time and versions read first are never newer than the entries
        var calculatedAt = clock.GetCurrentInstant();
        var installedPacks = await packs.ListVersionsAsync(cancellationToken);
        var state = JsonNode.Parse(CharacterPlay.AddTo(finishedState, play))!;
        var stats = await DeriveStatsAsync(state, session, cancellationToken);
        var request = JsonSerializer.SerializeToElement(new JsonObject { ["character"] = state });
        var rolls = new Dictionary<string, string>(StringComparer.Ordinal);
        foreach (var language in plugin.Manifest.Languages)
        {
            var described = await session.InvokeAsync(
                PluginOperation.DescribeRolls,
                (RulePluginSchemas.RollDescriptionRequest, request),
                RulePluginSchemas.RollDescriptions,
                0,
                language,
                cancellationToken);
            rolls[language] = described.Result.GetRawText();
        }

        return new CharacterCalculation(
            plugin.Manifest.Version.Value,
            calculatedAt,
            stats,
            rolls,
            session.UsedPacks.ToDictionary(
                pack => pack,
                pack => installedPacks.GetValueOrDefault(pack, CharacterCalculation.MissingPackVersion)),
            session.UsedEntries);
    }

    private static async Task<string> DeriveStatsAsync(
        JsonNode state, CharacterRuleSession session, CancellationToken cancellationToken)
    {
        var stats = await session.InvokeAsync(
            PluginOperation.DeriveStats,
            (RulePluginSchemas.CharacterDraft, JsonSerializer.SerializeToElement(state)),
            RulePluginSchemas.DerivedStats,
            0,
            LocalizedText.Fallback,
            cancellationToken);
        return stats.Result.GetRawText();
    }

    private static void MarkFormerAsOutdated(Character character)
    {
        if (character.Calculation is { } former)
        {
            character.RecordCalculation(former.AsOutdated());
        }
    }

    [LoggerMessage(Level = LogLevel.Warning, Message = "The values of character {CharacterId} could not be calculated with plugin version {PluginVersion}.")]
    private static partial void LogFailed(ILogger logger, Exception exception, Guid characterId, string pluginVersion);
}
