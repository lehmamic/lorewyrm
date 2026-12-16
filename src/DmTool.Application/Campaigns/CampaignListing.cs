using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Campaigns;

namespace DmTool.Application.Campaigns;

internal static class CampaignListing
{
    public static async Task<IReadOnlyList<CampaignResponse>> ToResponsesAsync(
        this IReadOnlyList<Campaign> campaigns,
        IWorldRepository worlds,
        IAuthorizationPolicy policy,
        CancellationToken cancellationToken)
    {
        var worldIds = campaigns.Select(campaign => campaign.WorldId).Distinct().ToList();
        var byId = (await worlds.FindByIdsAsync(worldIds, cancellationToken)).ToDictionary(world => world.Id);

        return
        [
            .. campaigns
                .Where(campaign => byId.ContainsKey(campaign.WorldId))
                .OrderBy(campaign => campaign.Name, StringComparer.CurrentCultureIgnoreCase)
                .Select(campaign => campaign.ToResponse(byId[campaign.WorldId], policy)),
        ];
    }
}
