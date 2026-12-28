using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.Compendium.Queries.GetEntryViews;

public sealed class GetEntryViewsQueryHandler(
    ICampaignRepository campaigns, RulePluginSelection plugins, IAuthorizationPolicy policy)
    : IQueryHandler<GetEntryViewsQuery, EntryViewsResponse>
{
    public async ValueTask<EntryViewsResponse> Handle(GetEntryViewsQuery query, CancellationToken cancellationToken)
    {
        var systemId = CompendiumSystemIds.Parse(query.SystemId);
        var plugin = await plugins.ResolveAsync(
            systemId, await LoadCampaignAsync(query.CampaignId, cancellationToken), cancellationToken);

        var types = EntryTypeDefinitions.Of(plugin).ByType;

        return plugin is null
            ? new EntryViewsResponse([], null, types)
            : new EntryViewsResponse(
                [.. EntryViewDefinitions.Of(plugin).Select(view => new EntryViewResponse(view.Key, view.Value))],
                PluginPackEntrySource.Of(plugin).Theme,
                types);
    }

    private async Task<Campaign?> LoadCampaignAsync(CampaignId? campaignId, CancellationToken cancellationToken)
    {
        if (campaignId is not { } id)
        {
            return null;
        }

        var campaign = await campaigns.LoadLiveAsync(id, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.View);
        return campaign;
    }
}
