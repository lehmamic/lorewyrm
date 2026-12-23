using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.RuleSystems;
using DmTool.Application.Worlds;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Worlds;

namespace DmTool.Application.Campaigns;

public sealed class CampaignResponses(
    IWorldRepository worlds, RuleSystemDirectory ruleSystems, IAuthorizationPolicy policy)
{
    public async Task<CampaignResponse> CreateAsync(Campaign campaign, CancellationToken cancellationToken) =>
        await CreateAsync(campaign, await worlds.LoadAsync(campaign.WorldId, cancellationToken), cancellationToken);

    public async Task<CampaignResponse> CreateAsync(
        Campaign campaign, World world, CancellationToken cancellationToken) =>
        campaign.ToResponse(world, await ruleSystems.LoadAsync(cancellationToken), policy);

    public async Task<IReadOnlyList<CampaignResponse>> CreateAsync(
        IReadOnlyList<Campaign> campaigns, CancellationToken cancellationToken)
    {
        var worldIds = campaigns.Select(campaign => campaign.WorldId).Distinct().ToList();
        var worldsById = (await worlds.FindByIdsAsync(worldIds, cancellationToken)).ToDictionary(world => world.Id);
        var systems = await ruleSystems.LoadAsync(cancellationToken);

        return
        [
            .. campaigns
                .Where(campaign => worldsById.ContainsKey(campaign.WorldId))
                .OrderBy(campaign => campaign.Name, StringComparer.CurrentCultureIgnoreCase)
                .Select(campaign => campaign.ToResponse(worldsById[campaign.WorldId], systems, policy)),
        ];
    }
}
