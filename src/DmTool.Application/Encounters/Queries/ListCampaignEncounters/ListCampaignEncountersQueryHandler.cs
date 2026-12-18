using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Domain.Authorization;
using Mediator;

namespace DmTool.Application.Encounters.Queries.ListCampaignEncounters;

public sealed class ListCampaignEncountersQueryHandler(
    ICampaignRepository campaigns,
    IEncounterRepository encounters,
    EncounterResponses responses,
    IAuthorizationPolicy policy)
    : IQueryHandler<ListCampaignEncountersQuery, IReadOnlyList<EncounterResponse>>
{
    public async ValueTask<IReadOnlyList<EncounterResponse>> Handle(
        ListCampaignEncountersQuery query, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(query.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.View);

        if (!policy.Can(campaign.Members, CampaignPermission.ViewSecrets))
        {
            return [];
        }

        var live = (await encounters.ListByCampaignAsync(campaign.Id, cancellationToken))
            .OrderBy(encounter => encounter.Title, StringComparer.OrdinalIgnoreCase)
            .ThenBy(encounter => encounter.Id.Value);

        return await responses.CreateAsync([.. live], campaign, cancellationToken);
    }
}
