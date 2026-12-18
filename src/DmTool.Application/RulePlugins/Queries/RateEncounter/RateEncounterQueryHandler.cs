using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Application.Exceptions;
using DmTool.Application.Statblocks;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.Statblocks;
using Mediator;

namespace DmTool.Application.RulePlugins.Queries.RateEncounter;

public sealed class RateEncounterQueryHandler(
    ICampaignRepository campaigns,
    IRulePluginRepository plugins,
    ICompendiumRepository compendium,
    ICompendiumSourceAccess sourceAccess,
    IStatblockRepository statblocks,
    StatblockRules statblockRules,
    StatblockResolver statblockResolver,
    IRuleEngine engine,
    IAuthorizationPolicy policy)
    : IQueryHandler<RateEncounterQuery, EncounterDifficultyResponse>
{
    public async ValueTask<EncounterDifficultyResponse> Handle(RateEncounterQuery query, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(query.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.View);
        Validate(query);

        var ids = query.Opponents.Select(opponent => opponent.EntryId).OfType<string>().Select(CompendiumEntryId.From).Distinct().ToArray();
        var entries = (await compendium.FindByIdsAsync(ids, cancellationToken)).ToDictionary(entry => entry.Id);
        EnsureKnown(campaign, ids, entries);
        EnsureUnlocked(entries.Values, await sourceAccess.GetForAsync(campaign, cancellationToken));
        var own = await ResolveStatblocksAsync(campaign, query, cancellationToken);

        var request = new JsonObject
        {
            ["party"] = new JsonArray([.. query.PartyLevels.Select(level => (JsonNode)new JsonObject { ["level"] = level })]),
            ["opponents"] = new JsonArray([.. query.Opponents.Select(opponent => (JsonNode)Opponent(opponent, entries, own))]),
        };

        var (plugin, _) = await plugins.ResolveForAsync(campaign, cancellationToken);
        var result = await engine.InvokeAsync(
            campaign,
            plugin,
            PluginOperation.Difficulty,
            (RulePluginSchemas.DifficultyRequest, JsonSerializer.SerializeToElement(request)),
            RulePluginSchemas.DifficultyResult,
            0,
            query.Locale,
            cancellationToken);

        return EncounterDifficultyReader.Read(result.Result);
    }

    private static void Validate(RateEncounterQuery query)
    {
        if (query.PartyLevels.Count is 0 or > RateEncounterQuery.MaxPartySize)
        {
            throw new InvalidInputException($"The party needs 1 to {RateEncounterQuery.MaxPartySize} characters.");
        }

        if (query.Opponents.Count > RateEncounterQuery.MaxOpponents)
        {
            throw new InvalidInputException($"Rate at most {RateEncounterQuery.MaxOpponents} kinds of opponents at once.");
        }

        if (query.Opponents.Any(opponent => opponent.EntryId is null == opponent.StatblockId is null))
        {
            throw new InvalidInputException("An opponent is either a compendium entry or a stat block of the campaign.");
        }

        var invalid = query.Opponents.Select(opponent => opponent.EntryId).OfType<string>().Where(id => !CompendiumEntryId.IsValid(id)).ToArray();
        if (invalid.Length > 0)
        {
            throw new InvalidInputException(
                $"These are no compendium entry ids (<system>:<type>:<slug>): {string.Join(", ", invalid)}.");
        }

        if (query.Opponents.Any(opponent => opponent.Quantity is < 1 or > RateEncounterQuery.MaxQuantity))
        {
            throw new InvalidInputException($"The quantity of an opponent is 1 to {RateEncounterQuery.MaxQuantity}.");
        }
    }

    private static void EnsureKnown(
        Campaign campaign, IEnumerable<CompendiumEntryId> ids, Dictionary<CompendiumEntryId, CompendiumEntry> entries)
    {
        var unknown = ids.Where(id => !entries.ContainsKey(id)).ToArray();
        if (unknown.Length > 0)
        {
            throw new ReferenceNotFoundException($"These compendium entries do not exist: {string.Join(", ", unknown)}.");
        }

        var foreign = entries.Values.Where(entry => entry.SystemId != campaign.RuleSystemId).Select(entry => entry.Id).ToArray();
        if (foreign.Length > 0)
        {
            throw new InvalidInputException(
                $"These compendium entries do not belong to {campaign.RuleSystemId}: {string.Join(", ", foreign)}.");
        }
    }

    private static void EnsureUnlocked(IEnumerable<CompendiumEntry> entries, SourceAccess access)
    {
        var locked = entries.Where(entry => entry.IsLocked(access)).Select(entry => entry.Id).ToArray();
        if (locked.Length > 0)
        {
            throw new ReferenceNotFoundException($"The books of these compendium entries are not unlocked: {string.Join(", ", locked)}.");
        }
    }

    private async Task<Dictionary<Guid, string>> ResolveStatblocksAsync(
        Campaign campaign, RateEncounterQuery query, CancellationToken cancellationToken)
    {
        Guid[] ids = [.. query.Opponents.Select(opponent => opponent.StatblockId).OfType<Guid>().Distinct()];
        if (ids.Length == 0)
        {
            return [];
        }

        var found = policy.Can(campaign.Members, CampaignPermission.ViewSecrets)
            ? await statblocks.FindLiveInAsync(
                campaign, [.. ids.Where(id => id != Guid.Empty).Select(StatblockId.From)], cancellationToken)
            : [];
        var unknown = ids.Except(found.Select(statblock => statblock.Id.Value)).ToArray();
        if (unknown.Length > 0)
        {
            throw new ReferenceNotFoundException($"These stat blocks do not exist: {string.Join(", ", unknown)}.");
        }

        var rules = await statblockRules.FindAsync(campaign, cancellationToken);
        var resolved = await statblockResolver.ResolveAsync(campaign, rules, found, query.Locale, cancellationToken);
        var withoutBase = resolved.Where(entry => !entry.IsBaseAvailable).Select(entry => entry.Statblock.Name).ToArray();

        return withoutBase.Length > 0
            ? throw new ReferenceNotFoundException(
                $"The base of these stat blocks is not available: {string.Join(", ", withoutBase)}.")
            : resolved.ToDictionary(entry => entry.Statblock.Id.Value, entry => entry.Data);
    }

    private static JsonObject Opponent(
        EncounterOpponent opponent,
        Dictionary<CompendiumEntryId, CompendiumEntry> entries,
        Dictionary<Guid, string> own)
    {
        if (opponent.StatblockId is { } statblockId)
        {
            return new JsonObject { ["data"] = JsonNode.Parse(own[statblockId]), ["quantity"] = opponent.Quantity };
        }

        var entry = entries[CompendiumEntryId.From(opponent.EntryId!)];
        var node = new JsonObject { ["entry"] = entry.Id.Value };
        if (entry.Rules.Data is { } data)
        {
            node["data"] = JsonNode.Parse(data);
        }

        node["quantity"] = opponent.Quantity;
        return node;
    }
}
