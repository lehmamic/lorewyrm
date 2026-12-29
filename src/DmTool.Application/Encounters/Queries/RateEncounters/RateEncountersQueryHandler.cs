using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Authorization;
using DmTool.Application.Characters;
using DmTool.Application.Exceptions;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Authorization;
using DmTool.Domain.Encounters;
using Mediator;
using Microsoft.Extensions.Logging;

namespace DmTool.Application.Encounters.Queries.RateEncounters;

public sealed partial class RateEncountersQueryHandler(
    IEncounterRepository encounters,
    ICharacterRepository characters,
    RulePluginSelection plugins,
    EncounterAccess access,
    CombatantSourceLoader sourceLoader,
    OpponentNames opponentNames,
    CharacterRuleEngine engine,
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
            var session = plugin is null ? null : await engine.OpenForCampaignAsync(campaign, plugin, cancellationToken);
            var sources = await sourceLoader.LoadAsync(
                campaign, group.SelectMany(encounter => encounter.OpponentsBeside(party)), query.Locale, cancellationToken);
            var names = await opponentNames.LoadAsync(
                group.SelectMany(encounter => encounter.OpponentsBeside(party))
                    .Select(opponent => new StoredOpponent(campaign, opponent.Source.EntryId, opponent.Source.NpcId)),
                cancellationToken);

            foreach (var encounter in group)
            {
                int[] levels =
                [
                    .. encounter.ParticipantsAmong(party).Select(character => CharacterState.LevelOf(character.State)),
                ];
                ratings.Add(await RateAsync(
                    encounter, [.. encounter.OpponentsBeside(party)], session, levels, sources, names, query.Locale, cancellationToken));
            }
        }

        return ratings;
    }

    private static JsonObject? OpponentOf(Combatant combatant, CombatantSources sources) =>
        sources.Find(combatant) switch
        {
            { Entry: { } entry } => entry.ToOpponent(combatant.Quantity),
            { Statblock: { } data } => EncounterDifficultyCalculation.ToOpponent(data, combatant.Quantity),
            _ => null,
        };

    private static EncounterRatingResponse NotRated(
        Encounter encounter, EncounterRatingIssue issue, IEnumerable<string>? opponents = null) =>
        new(
            encounter.Id.Value,
            Difficulty: null,
            issue,
            [.. (opponents ?? []).Distinct(StringComparer.Ordinal)]);

    private async Task<EncounterRatingResponse> RateAsync(
        Encounter encounter,
        Combatant[] opponents,
        CharacterRuleSession? session,
        int[] levels,
        CombatantSources sources,
        ShownOpponentNames names,
        string locale,
        CancellationToken cancellationToken)
    {
        if (session is null)
        {
            return NotRated(encounter, EncounterRatingIssue.NotSupported);
        }

        if (levels.Length == 0)
        {
            return NotRated(encounter, EncounterRatingIssue.NoParticipants);
        }

        Combatant[] withoutStatblock = [.. opponents.Where(sources.IsNpcWithoutStatblock)];
        if (withoutStatblock.Length > 0)
        {
            return NotRated(encounter, EncounterRatingIssue.OpponentWithoutStatblock, withoutStatblock.Select(NameOf));
        }

        var resolved = opponents.Select(combatant => (Combatant: combatant, Data: OpponentOf(combatant, sources))).ToArray();
        Combatant[] missing = [.. resolved.Where(entry => entry.Data is null).Select(entry => entry.Combatant)];
        if (missing.Length > 0)
        {
            return NotRated(encounter, EncounterRatingIssue.OpponentNotAvailable, missing.Select(NameOf));
        }

        try
        {
            var difficulty = await session.RateAsync(
                levels, resolved.Select(entry => entry.Data!), locale, cancellationToken);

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

        string NameOf(Combatant combatant) => names.Of(encounter.CampaignId, combatant.Source.EntryId, combatant.Source.NpcId, combatant.Name);
    }

    [LoggerMessage(Level = LogLevel.Warning, Message = "The encounter {EncounterId} could not be rated.")]
    private static partial void LogNotRatable(ILogger logger, Exception exception, Guid encounterId);
}
