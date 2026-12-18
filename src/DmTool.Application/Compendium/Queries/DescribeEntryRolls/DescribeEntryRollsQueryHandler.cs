using System.Text.Json;
using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Application.Exceptions;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using Mediator;

namespace DmTool.Application.Compendium.Queries.DescribeEntryRolls;

public sealed class DescribeEntryRollsQueryHandler(
    ICompendiumRepository compendium,
    ICompendiumSourceAccess sourceAccess,
    ICampaignRepository campaigns,
    IRulePluginRepository plugins,
    CharacterRuleEngine engine,
    IAuthorizationPolicy policy)
    : IQueryHandler<DescribeEntryRollsQuery, IReadOnlyList<RollDescriptionResponse>>
{
    public async ValueTask<IReadOnlyList<RollDescriptionResponse>> Handle(
        DescribeEntryRollsQuery query, CancellationToken cancellationToken)
    {
        var id = CompendiumEntryIds.Parse([query.EntryId], 1)[0];
        var entry = (await compendium.FindByIdsAsync([id], cancellationToken)).SingleOrDefault()
            ?? throw new ResourceNotFoundException("compendium entry");

        var campaign = await LoadCampaignAsync(query, entry, cancellationToken);
        var (system, plugin) = await ResolvePluginAsync(entry, campaign, cancellationToken);
        if (query.Character is { } character)
        {
            entry.SystemId.EnsureSameSystem(character);
        }

        var access = campaign is null
            ? await sourceAccess.GetAsync(null, includeOwnBooks: query.IncludeOwnBooks, cancellationToken)
            : await sourceAccess.GetForAsync(campaign, includeOwnBooks: query.IncludeOwnBooks, cancellationToken);
        var rules = entry.SelectRules(access);
        if (rules.Rolls is not { } json || Parse(json) is not { ValueKind: JsonValueKind.Array } rolls || rolls.GetArrayLength() == 0)
        {
            return [];
        }

        var request = new Dictionary<string, JsonElement> { ["rolls"] = rolls };
        if (query.Character is { } owner)
        {
            request["character"] = owner;
        }

        if (query.SlotLevel is { } slotLevel)
        {
            request["options"] = JsonSerializer.SerializeToElement(new Dictionary<string, int> { ["slotLevel"] = slotLevel });
        }

        var result = await engine.Open(system, plugin, access).InvokeAsync(
            PluginOperation.DescribeRolls,
            (RulePluginSchemas.RollDescriptionRequest, JsonSerializer.SerializeToElement(request)),
            RulePluginSchemas.RollDescriptions,
            0,
            query.Locale,
            cancellationToken);

        return RollDescriptionReader.ReadAll(result.Result);
    }

    private async Task<Campaign?> LoadCampaignAsync(
        DescribeEntryRollsQuery query, CompendiumEntry entry, CancellationToken cancellationToken)
    {
        if (query.CampaignId is not { } id)
        {
            return null;
        }

        var campaign = await campaigns.LoadLiveAsync(id, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.View);
        if (campaign.RuleSystemId == entry.SystemId)
        {
            return campaign;
        }

        return query.AllowOtherSystem
            ? null
            : throw new InvalidInputException($"The entry {entry.Id} belongs to {entry.SystemId}, not to {campaign.RuleSystemId}.");
    }

    private async Task<((RuleSystemId, int) System, RulePlugin? Plugin)> ResolvePluginAsync(
        CompendiumEntry entry, Campaign? campaign, CancellationToken cancellationToken)
    {
        if (campaign is null)
        {
            var (latest, major) = await plugins.ResolveLatestForSystemAsync(entry.SystemId, cancellationToken);
            return ((entry.SystemId, major), latest);
        }

        var (current, _) = await plugins.ResolveForAsync(campaign, cancellationToken);
        return ((campaign.RuleSystemId, campaign.RuleSystemMajor), current);
    }

    private static JsonElement Parse(string json)
    {
        using var document = JsonDocument.Parse(json);
        return document.RootElement.Clone();
    }
}
