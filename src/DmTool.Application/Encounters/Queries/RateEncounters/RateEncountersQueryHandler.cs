using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Authorization;
using DmTool.Application.Characters;
using DmTool.Application.Exceptions;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Articles;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.Encounters;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.Statblocks;
using Mediator;
using Microsoft.Extensions.Logging;

namespace DmTool.Application.Encounters.Queries.RateEncounters;

public sealed partial class RateEncountersQueryHandler(
    IEncounterRepository encounters,
    ICharacterRepository characters,
    IArticleRepository articles,
    IRulePluginRepository plugins,
    EncounterAccess access,
    OpponentLoader opponentLoader,
    IRuleEngine engine,
    IAuthorizationPolicy policy,
    ILogger<RateEncountersQueryHandler> logger)
    : IQueryHandler<RateEncountersQuery, IReadOnlyList<EncounterRatingResponse>>
{
    public async ValueTask<IReadOnlyList<EncounterRatingResponse>> Handle(
        RateEncountersQuery query, CancellationToken cancellationToken)
    {
        var live = (await encounters.FindByIdsAsync(query.EncounterIds, cancellationToken))
            .Where(encounter => !encounter.IsDeleted);
        var ratings = new List<EncounterRatingResponse>();

        foreach (var group in live.GroupBy(encounter => encounter.CampaignId))
        {
            var campaign = await access.AuthorizeAsync(group.Key, CampaignPermission.ViewSecrets, policy, cancellationToken);
            var party = await characters.ListByCampaignAsync(campaign.Id, cancellationToken);
            var (plugin, _) = await plugins.ResolveForAsync(campaign, cancellationToken);
            var sources = await LoadSourcesAsync(campaign, [.. group], query.Locale, cancellationToken);

            foreach (var encounter in group)
            {
                int[] levels =
                [
                    .. encounter.ParticipantsAmong(party).Select(character => CharacterState.LevelOf(character.State)),
                ];
                ratings.Add(await RateAsync(
                    encounter, campaign, plugin, levels, sources, query.Locale, cancellationToken));
            }
        }

        return ratings;
    }

    private static EncounterRatingResponse NotRated(
        Encounter encounter, EncounterRatingIssue issue, IEnumerable<Combatant>? opponents = null) =>
        new(
            encounter.Id.Value,
            Difficulty: null,
            issue,
            [.. (opponents ?? []).Select(combatant => combatant.Name).Distinct(StringComparer.Ordinal)]);

    private async Task<EncounterRatingResponse> RateAsync(
        Encounter encounter,
        Campaign campaign,
        RulePlugin? plugin,
        int[] levels,
        OpponentSources sources,
        string locale,
        CancellationToken cancellationToken)
    {
        if (plugin is null)
        {
            return NotRated(encounter, EncounterRatingIssue.NotSupported);
        }

        if (levels.Length == 0)
        {
            return NotRated(encounter, EncounterRatingIssue.NoParticipants);
        }

        var opponents = encounter.Opponents.ToArray();
        Combatant[] withoutStatblock = [.. opponents.Where(sources.IsNpcWithoutStatblock)];
        if (withoutStatblock.Length > 0)
        {
            return NotRated(encounter, EncounterRatingIssue.OpponentWithoutStatblock, withoutStatblock);
        }

        var resolved = opponents.Select(combatant => (Combatant: combatant, Data: sources.Find(combatant))).ToArray();
        Combatant[] missing = [.. resolved.Where(entry => entry.Data is null).Select(entry => entry.Combatant)];
        if (missing.Length > 0)
        {
            return NotRated(encounter, EncounterRatingIssue.OpponentNotAvailable, missing);
        }

        try
        {
            var difficulty = await engine.RateAsync(
                campaign, plugin, levels, resolved.Select(entry => entry.Data!), locale, cancellationToken);

            return new EncounterRatingResponse(encounter.Id.Value, difficulty, Issue: null, []);
        }
        catch (RuleEngineException exception) when (exception.Failure == RuleEngineFailure.UnsupportedOperation)
        {
            return NotRated(encounter, EncounterRatingIssue.NotSupported);
        }
        catch (Exception exception) when (exception is RuleEngineException or InvalidInputException)
        {
            LogNotRatable(logger, exception, encounter.Id.Value);
            return NotRated(encounter, EncounterRatingIssue.NotRatable);
        }
    }

    private async Task<OpponentSources> LoadSourcesAsync(
        Campaign campaign, IReadOnlyList<Encounter> rated, string locale, CancellationToken cancellationToken)
    {
        CombatantSource[] sources =
        [
            .. rated.SelectMany(encounter => encounter.Opponents).Select(combatant => combatant.Source).Distinct(),
        ];
        ArticleId[] npcIds = [.. sources.Select(source => source.NpcId).OfType<ArticleId>()];
        var npcs = npcIds.Length == 0
            ? []
            : (await articles.ListByIdsAsync(npcIds, cancellationToken))
                .Where(article => article.IsNpcOf(campaign.Id))
                .ToDictionary(article => article.Id, article => article.Npc?.Statblock?.Value);

        CompendiumEntryId[] entryIds =
        [
            .. sources.Select(source => source.EntryId)
                .Concat(npcs.Values.Select(statblock => statblock?.EntryId))
                .OfType<CompendiumEntryId>()
                .Distinct(),
        ];
        StatblockId[] statblockIds =
        [
            .. sources.Select(source => source.StatblockId)
                .Concat(npcs.Values.Select(statblock => statblock?.StatblockId))
                .OfType<StatblockId>()
                .Distinct(),
        ];

        return new OpponentSources(
            npcs,
            (await opponentLoader.LoadEntriesAsync(campaign, entryIds, cancellationToken)).Usable,
            (await opponentLoader.LoadStatblocksAsync(campaign, statblockIds, locale, cancellationToken)).Data);
    }

    [LoggerMessage(Level = LogLevel.Warning, Message = "The encounter {EncounterId} could not be rated.")]
    private static partial void LogNotRatable(ILogger logger, Exception exception, Guid encounterId);
}
