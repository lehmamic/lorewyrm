using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Authorization;
using Mediator;

namespace DmTool.Application.Encounters.Queries.GetEncounter;

public sealed class GetEncounterQueryHandler(
    IEncounterRepository encounters, EncounterAccess access, EncounterResponses responses, IAuthorizationPolicy policy)
    : IQueryHandler<GetEncounterQuery, EncounterResponse>
{
    public async ValueTask<EncounterResponse> Handle(GetEncounterQuery query, CancellationToken cancellationToken)
    {
        var encounter = await encounters.LoadLiveAsync(query.EncounterId, cancellationToken);
        var campaign = await access.AuthorizeAsync(
            encounter.CampaignId, CampaignPermission.ViewSecrets, policy, cancellationToken);

        return await responses.CreateAsync(encounter, campaign, cancellationToken);
    }
}
