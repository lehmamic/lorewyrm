using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Compendium;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using Microsoft.Extensions.Logging;
using NodaTime;

namespace DmTool.Application.Characters;

public sealed partial class CharacterCalculator(
    CharacterRuleEngine engine, IContentPackRepository packs, IClock clock, ILogger<CharacterCalculator> logger)
{
    public async Task CalculateAsync(
        Character character, CharacterRuleSet ruleSet, SourceAccess access, CancellationToken cancellationToken)
    {
        if (ruleSet.Plugin is not { } plugin)
        {
            return;
        }

        // An import saves the pack after its entries, so a time and versions read first are never newer than the entries
        var calculatedAt = clock.GetCurrentInstant();
        var installedPacks = await packs.ListVersionsAsync(cancellationToken);

        try
        {
            var session = engine.Open((ruleSet.SystemId, ruleSet.Major), plugin, access);
            var state = JsonNode.Parse(CharacterPlay.AddTo(character.RequireFinishedState(), character.Play))!;
            var stats = await session.InvokeAsync(
                PluginOperation.DeriveStats,
                (RulePluginSchemas.CharacterDraft, JsonSerializer.SerializeToElement(state)),
                RulePluginSchemas.DerivedStats,
                0,
                LocalizedText.Fallback,
                cancellationToken);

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

            character.RecordCalculation(new CharacterCalculation(
                plugin.Manifest.Version.Value,
                calculatedAt,
                stats.Result.GetRawText(),
                rolls,
                session.UsedPacks.ToDictionary(
                    pack => pack,
                    pack => installedPacks.GetValueOrDefault(pack, CharacterCalculation.MissingPackVersion)),
                session.UsedEntries));
        }
        catch (RuleEngineException exception)
        {
            LogFailed(logger, exception, character.Id.Value);
        }
    }

    [LoggerMessage(Level = LogLevel.Warning, Message = "The values of character {CharacterId} could not be calculated.")]
    private static partial void LogFailed(ILogger logger, Exception exception, Guid characterId);
}
