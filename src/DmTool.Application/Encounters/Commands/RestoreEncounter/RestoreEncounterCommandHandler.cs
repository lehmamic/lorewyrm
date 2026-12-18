using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Encounters.Commands.RestoreEncounter;

public sealed class RestoreEncounterCommandHandler(
    IEncounterRepository encounters,
    EncounterAccess access,
    EncounterResponses responses,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<RestoreEncounterCommand, EncounterResponse>
{
    public async ValueTask<EncounterResponse> Handle(RestoreEncounterCommand command, CancellationToken cancellationToken)
    {
        var encounter = await encounters.LoadAsync(command.EncounterId, cancellationToken);
        var campaign = await access.AuthorizeAsync(
            encounter.CampaignId, CampaignPermission.EditContent, policy, cancellationToken);

        encounter.Restore(clock.GetCurrentInstant());
        await encounters.UpdateAsync(encounter, cancellationToken);

        return await responses.CreateAsync(encounter, campaign, cancellationToken);
    }
}
