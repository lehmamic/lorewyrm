using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Exceptions;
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
    IRulePluginRepository plugins,
    CombatantSourceLoader sourceLoader,
    StatblockRules statblockRules,
    StatblockResolver statblockResolver,
    ILogger<ContenderLoader> logger)
{
    internal async Task<IReadOnlyList<Contender>> LoadAsync(
        Campaign campaign, Encounter encounter, string locale, CancellationToken cancellationToken)
    {
        var (plugin, _) = await plugins.ResolveForAsync(campaign, cancellationToken);
        var initiative = plugin is null ? null : InitiativeDefinition.Find(plugin.Pack);
        var rules = initiative is null ? null : await statblockRules.FindAsync(campaign, cancellationToken);
        var sources = await LoadSourcesAsync(campaign, encounter, locale, cancellationToken);
        var known = new Dictionary<CombatantSource, FighterValues>();
        var combatants = new List<Contender>();

        foreach (var combatant in encounter.Combatants)
        {
            if (!known.TryGetValue(combatant.Source, out var values))
            {
                values = sources.FindCharacterId(combatant) is { } id
                    ? ValuesOf(await characters.FindByIdAsync(id, cancellationToken), initiative)
                    : await DescribeAsync(
                        campaign, combatant, sources, rules, initiative, locale, cancellationToken);
                known[combatant.Source] = values;
            }

            combatants.Add(Contender.Of(combatant, sources.FindCharacterId(combatant), values));
        }

        var party = encounter.ParticipantsAmong(await characters.ListByCampaignAsync(campaign.Id, cancellationToken))
            .Where(character => character.NpcArticleId is null)
            .Select(character => Contender.Of(character, ValuesOf(character, initiative)));

        return [.. party, .. combatants];
    }

    private static FighterValues ValuesOf(Character? character, InitiativeDefinition? initiative) =>
        initiative is not null && character?.Calculation is { } calculation
            ? initiative.ReadCharacter(calculation.Stats)
            : FighterValues.Unknown;

    private async Task<CombatantSources> LoadSourcesAsync(
        Campaign campaign, Encounter encounter, string locale, CancellationToken cancellationToken)
    {
        try
        {
            return await sourceLoader.LoadAsync(campaign, encounter.Combatants, locale, cancellationToken);
        }
        catch (Exception exception) when (exception is RuleEngineException or InvalidInputException)
        {
            LogNotDescribed(logger, exception, encounter.Title);
            return await sourceLoader.LoadWithoutStatblocksAsync(campaign, encounter.Combatants, cancellationToken);
        }
    }

    private async Task<FighterValues> DescribeAsync(
        Campaign campaign,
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
                : (await statblockResolver.ReadEntryAsync(campaign, rules, entry, locale, cancellationToken)).Data;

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
    private static partial void LogNotDescribed(ILogger logger, Exception exception, string name);
}
