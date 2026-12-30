using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Compendium;
using DmTool.Application.Exceptions;
using DmTool.Application.Logging;
using DmTool.Application.RulePlugins;
using DmTool.Application.Statblocks;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Encounters;
using DmTool.Domain.Sessions;
using Microsoft.Extensions.Logging;

namespace DmTool.Application.Encounters;

public sealed partial class ContenderLoader(
    ICharacterRepository characters,
    RulePluginSelection plugins,
    CombatantSourceLoader sourceLoader,
    StatblockRules statblockRules,
    EntryReplacementCatalog replacements,
    ILogger<ContenderLoader> logger)
{
    internal async Task<IReadOnlyList<Contender>> LoadAsync(
        Campaign campaign,
        IReadOnlyList<Character> party,
        IReadOnlyList<Combatant> combatants,
        string locale,
        CancellationToken cancellationToken)
    {
        var (plugin, _) = await plugins.ResolveForAsync(campaign, cancellationToken);
        var initiative = plugin is null ? null : InitiativeDefinition.Find(plugin.Pack);
        var rules = initiative is null ? null : await statblockRules.FindAsync(campaign, cancellationToken);
        var sources = await LoadSourcesAsync(campaign, combatants, locale, cancellationToken);
        var renamed = await replacements.LoadAsync(campaign.RuleSystemId, plugin: null, cancellationToken);
        var known = new Dictionary<CombatantSource, FighterValues>();
        var contenders = party.Select(character => Contender.Of(character, ValuesOf(character, initiative))).ToList();

        foreach (var combatant in combatants)
        {
            if (!known.TryGetValue(combatant.Source, out var values))
            {
                values = sources.FindCharacterId(combatant) is { } id
                    ? ValuesOf(await characters.FindByIdAsync(id, cancellationToken), initiative)
                    : await DescribeAsync(combatant, sources, rules, initiative, locale, cancellationToken);
                known[combatant.Source] = values;
            }

            contenders.Add(Contender.Of(combatant, sources.FindCharacterId(combatant), values, renamed));
        }

        return contenders;
    }

    private static FighterValues ValuesOf(Character? character, InitiativeDefinition? initiative) =>
        initiative is not null && character?.Calculation is { } calculation
            ? initiative.ReadCharacter(calculation)
            : FighterValues.Unknown;

    private async Task<CombatantSources> LoadSourcesAsync(
        Campaign campaign, IReadOnlyList<Combatant> combatants, string locale, CancellationToken cancellationToken)
    {
        try
        {
            return await sourceLoader.LoadAsync(campaign, combatants, locale, cancellationToken);
        }
        catch (Exception exception) when (exception is RuleEngineException or InvalidInputException)
        {
            LogNotDescribed(logger, exception, campaign.Name);
            return await sourceLoader.LoadWithoutStatblocksAsync(campaign, combatants, cancellationToken);
        }
    }

    private async Task<FighterValues> DescribeAsync(
        Combatant combatant,
        CombatantSources sources,
        StatblockRuleSet? rules,
        InitiativeDefinition? initiative,
        string locale,
        CancellationToken cancellationToken)
    {
        if (rules is null || initiative is null)
        {
            return FighterValues.Unknown;
        }

        try
        {
            var (entry, statblock) = sources.Find(combatant);
            var data = entry is null
                ? statblock
                : await rules.ReadAsync(entry, sources.FindChoices(combatant), locale, cancellationToken);

            return data is null
                ? FighterValues.Unknown
                : initiative.ReadStatblock(await rules.DescribeAsync(data, locale, cancellationToken));
        }
        catch (Exception exception) when (exception is RuleEngineException or InvalidInputException)
        {
            LogNotDescribed(logger, exception, combatant.Name);
            return FighterValues.Unknown;
        }
    }

    [LoggerMessage(Level = LogLevel.Warning, Message = "The fighting values of '{Name}' could not be read.")]
    private static partial void LogNotDescribed(ILogger logger, Exception exception, [PrivateContent] string name);
}
