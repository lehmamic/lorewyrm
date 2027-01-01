using System.Text.Json;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Exceptions;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using Microsoft.Extensions.Logging;
using NodaTime;

namespace DmTool.Application.Characters;

public sealed partial class CalculationRepeater(
    ICharacterRepository characters,
    CharacterRules rules,
    CharacterOptions options,
    CharacterCalculator calculator,
    IContentPackRepository packs,
    IClock clock,
    ILogger<CalculationRepeater> logger)
{
    public async Task RepeatIfDueAsync(Character character, Campaign? campaign, CancellationToken cancellationToken)
    {
        var now = clock.GetCurrentInstant();
        if (!character.CanRepeatCalculation(now))
        {
            return;
        }

        var ruleSet = await rules.ResolveAsync(character, campaign, cancellationToken);
        if (ruleSet.Plugin is not { } plugin)
        {
            return;
        }

        var installedPacks = character.Calculation?.DependsOnPacks(plugin) == true
            ? await packs.ListAsync(cancellationToken)
            : [];
        if (!character.IsCalculationDue(now, plugin, installedPacks))
        {
            return;
        }

        try
        {
            // The owner's books, so that who reads the character has no say in what is stored
            var access = await options.AccessOfOwnerAsync(character, campaign, withBooksOfCaller: true, cancellationToken);
            if ((await options.FindLockedInAsync(character, plugin, access, cancellationToken)).Count > 0)
            {
                return;
            }

            await calculator.CalculateAsync(character, ruleSet, access, cancellationToken);
        }
        catch (Exception exception) when (exception is InvalidInputException or JsonException)
        {
            // The stored state does not fit the schema of a newer plugin, which must not break the read
            LogUnfit(logger, exception, character.Id.Value, plugin.Manifest.Version.Value);
            character.RecordFailedCalculation(clock.GetCurrentInstant());
        }

        await characters.UpdateAsync(character, cancellationToken);
    }

    [LoggerMessage(Level = LogLevel.Warning, Message = "The stored state of character {CharacterId} does not fit plugin version {PluginVersion}.")]
    private static partial void LogUnfit(ILogger logger, Exception exception, Guid characterId, string pluginVersion);
}
