using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Application.Exceptions;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.Statblocks;
using Mediator;

namespace DmTool.Application.RulePlugins.Queries.RateEncounter;

public sealed class RateEncounterQueryHandler(
    ICampaignRepository campaigns,
    RulePluginSelection plugins,
    OpponentLoader opponents,
    CharacterRuleEngine engine,
    IAuthorizationPolicy policy)
    : IQueryHandler<RateEncounterQuery, EncounterDifficultyResponse>
{
    public async ValueTask<EncounterDifficultyResponse> Handle(RateEncounterQuery query, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(query.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.View);
        Validate(query);

        var entries = await LoadEntriesAsync(campaign, query, cancellationToken);
        var own = await LoadStatblocksAsync(campaign, query, cancellationToken);
        var (plugin, _) = await plugins.ResolveForAsync(campaign, cancellationToken);

        var session = await engine.OpenForCampaignAsync(campaign, plugin, cancellationToken);

        return await session.RateAsync(
            query.PartyLevels,
            query.Opponents.Select(opponent => Opponent(opponent, entries, own)),
            query.Locale,
            cancellationToken);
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

    private static JsonObject Opponent(
        EncounterOpponent opponent,
        IReadOnlyDictionary<CompendiumEntryId, EntryReading> entries,
        IReadOnlyDictionary<StatblockId, string> own) =>
        opponent.StatblockId is { } statblockId
            ? EncounterDifficultyCalculation.ToOpponent(own[StatblockId.From(statblockId)], opponent.Quantity)
            : entries[CompendiumEntryId.From(opponent.EntryId!)].ToOpponent(opponent.Quantity);

    private async Task<IReadOnlyDictionary<CompendiumEntryId, EntryReading>> LoadEntriesAsync(
        Campaign campaign, RateEncounterQuery query, CancellationToken cancellationToken)
    {
        CompendiumEntryId[] ids =
        [
            .. query.Opponents.Select(opponent => opponent.EntryId).OfType<string>().Select(CompendiumEntryId.From).Distinct(),
        ];
        var entries = await opponents.LoadEntriesAsync(campaign, ids, cancellationToken);

        return entries switch
        {
            { Unknown: [_, ..] unknown } => throw new ReferenceNotFoundException(
                $"These compendium entries do not exist: {string.Join(", ", unknown)}."),
            { Foreign: [_, ..] foreign } => throw new InvalidInputException(
                $"These compendium entries do not belong to {campaign.RuleSystemId}: {string.Join(", ", foreign)}."),
            { Locked: [_, ..] locked } => throw new ReferenceNotFoundException(
                $"The books of these compendium entries are not unlocked: {string.Join(", ", locked)}."),
            _ => entries.Usable,
        };
    }

    private async Task<IReadOnlyDictionary<StatblockId, string>> LoadStatblocksAsync(
        Campaign campaign, RateEncounterQuery query, CancellationToken cancellationToken)
    {
        Guid[] ids = [.. query.Opponents.Select(opponent => opponent.StatblockId).OfType<Guid>().Distinct()];
        if (ids.Contains(Guid.Empty) || (ids.Length > 0 && !policy.Can(campaign.Members, CampaignPermission.ViewSecrets)))
        {
            throw Unknown(ids);
        }

        var own = await opponents.LoadStatblocksAsync(
            campaign, [.. ids.Select(StatblockId.From)], query.Locale, cancellationToken);
        if (own.Unknown.Count > 0)
        {
            throw Unknown(own.Unknown.Select(id => id.Value));
        }

        return own.WithoutBase.Count > 0
            ? throw new ReferenceNotFoundException(
                $"The base of these stat blocks is not available: {string.Join(", ", own.WithoutBase.Select(statblock => statblock.Name))}.")
            : own.Data;

        static ReferenceNotFoundException Unknown(IEnumerable<Guid> ids) =>
            new($"These stat blocks do not exist: {string.Join(", ", ids)}.");
    }
}
