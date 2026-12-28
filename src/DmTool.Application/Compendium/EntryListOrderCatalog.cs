using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Campaigns;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Compendium;

public sealed class EntryListOrderCatalog(RulePluginSelection plugins, ICampaignRepository campaigns)
{
    internal async Task<EntryListOrder?> LoadAsync(
        RuleSystemId systemId, IReadOnlyList<string> types, CampaignId? campaignId, CancellationToken cancellationToken)
    {
        if (types.Count == 0)
        {
            return null;
        }

        var campaign = campaignId is { } id ? await campaigns.FindByIdAsync(id, cancellationToken) : null;

        return await plugins.ResolveAsync(systemId, campaign, cancellationToken) is { } plugin
               && EntryListOrder.Of(plugin) is var order
               && order.Orders(types)
            ? order
            : null;
    }
}
