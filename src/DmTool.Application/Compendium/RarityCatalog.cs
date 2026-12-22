using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Compendium;

public sealed class RarityCatalog(IRulePluginRepository plugins, ICampaignRepository campaigns)
{
    internal async Task<RarityLabels> LoadAsync(
        IEnumerable<CompendiumEntry> entries, CampaignId? campaignId, string locale, CancellationToken cancellationToken)
    {
        var systems = entries.Select(entry => entry.SystemId).Distinct().ToArray();
        var campaign = systems.Length > 0 && campaignId is { } id ? await campaigns.FindByIdAsync(id, cancellationToken) : null;
        var definitions = new Dictionary<RuleSystemId, RarityDefinition>();

        foreach (var system in systems)
        {
            if (await ResolveAsync(system, campaign, cancellationToken) is { } plugin && RarityDefinition.Of(plugin) is { } definition)
            {
                definitions[system] = definition;
            }
        }

        return new RarityLabels(definitions, locale);
    }

    private async Task<RulePlugin?> ResolveAsync(
        RuleSystemId systemId, Campaign? campaign, CancellationToken cancellationToken) =>
        campaign?.RuleSystemId == systemId
            ? (await plugins.ResolveForAsync(campaign, cancellationToken)).Current
            : (await plugins.ResolveLatestForSystemAsync(systemId, cancellationToken)).Plugin;
}
