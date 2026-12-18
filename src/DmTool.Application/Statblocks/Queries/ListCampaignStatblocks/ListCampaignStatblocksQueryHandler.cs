using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Domain.Authorization;
using Mediator;

namespace DmTool.Application.Statblocks.Queries.ListCampaignStatblocks;

public sealed class ListCampaignStatblocksQueryHandler(
    ICampaignRepository campaigns, IStatblockRepository statblocks, IAuthorizationPolicy policy)
    : IQueryHandler<ListCampaignStatblocksQuery, IReadOnlyList<StatblockResponse>>
{
    public async ValueTask<IReadOnlyList<StatblockResponse>> Handle(ListCampaignStatblocksQuery query, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(query.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.View);

        if (!policy.Can(campaign.Members, CampaignPermission.ViewSecrets))
        {
            return [];
        }

        return
        [
            .. (await statblocks.ListByCampaignAsync(campaign.Id, cancellationToken))
                .OrderBy(statblock => statblock.Name, StringComparer.OrdinalIgnoreCase)
                .ThenBy(statblock => statblock.Id.Value)
                .Select(statblock => statblock.ToResponse()),
        ];
    }
}
