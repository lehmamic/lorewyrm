using System.Text.Json;
using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Application.RulePlugins;
using DmTool.Domain;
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
    IRuleEngine engine,
    IAuthorizationPolicy policy)
    : IQueryHandler<DescribeEntryRollsQuery, IReadOnlyList<RollDescriptionResponse>>
{
    public async ValueTask<IReadOnlyList<RollDescriptionResponse>> Handle(
        DescribeEntryRollsQuery query, CancellationToken cancellationToken)
    {
        var id = CompendiumEntryIds.Parse([query.EntryId], 1)[0];
        var entry = (await compendium.FindByIdsAsync([id], cancellationToken)).SingleOrDefault()
            ?? throw new ResourceNotFoundException("compendium entry");

        var (system, plugin) = await ResolvePluginAsync(entry, query.CampaignId, cancellationToken);
        if (query.Character is { } character)
        {
            entry.SystemId.EnsureSameSystem(character);
        }

        var rules = entry.SelectRules(await sourceAccess.GetAsync(cancellationToken));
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

        var result = await engine.InvokeAsync(
            system,
            plugin,
            PluginOperation.DescribeRolls,
            (RulePluginSchemas.RollDescriptionRequest, JsonSerializer.SerializeToElement(request)),
            RulePluginSchemas.RollDescriptions,
            0,
            query.Locale,
            cancellationToken);

        return RollDescriptionReader.ReadAll(result.Result);
    }

    private async Task<((RuleSystemId, int) System, RulePlugin? Plugin)> ResolvePluginAsync(
        CompendiumEntry entry, CampaignId? campaignId, CancellationToken cancellationToken)
    {
        if (campaignId is not { } id)
        {
            var (latest, major) = await plugins.ResolveLatestForSystemAsync(entry.SystemId, cancellationToken);
            return ((entry.SystemId, major), latest);
        }

        var campaign = await campaigns.LoadLiveAsync(id, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.View);
        if (campaign.RuleSystemId != entry.SystemId)
        {
            throw new DomainException($"The entry {entry.Id} belongs to {entry.SystemId}, not to {campaign.RuleSystemId}.");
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
