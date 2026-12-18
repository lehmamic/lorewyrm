using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Authorization;
using DmTool.Domain.Encounters;
using Mediator;
using NodaTime;

namespace DmTool.Application.Encounters.Commands.DeleteEncounter;

public sealed class DeleteEncounterCommandHandler(
    IEncounterRepository encounters, EncounterAccess access, IAuthorizationPolicy policy, IClock clock)
    : ICommandHandler<DeleteEncounterCommand, EncounterId>
{
    public async ValueTask<EncounterId> Handle(DeleteEncounterCommand command, CancellationToken cancellationToken)
    {
        var encounter = await encounters.LoadLiveAsync(command.EncounterId, cancellationToken);
        await access.AuthorizeAsync(encounter.CampaignId, CampaignPermission.EditContent, policy, cancellationToken);

        encounter.Delete(clock.GetCurrentInstant());
        await encounters.UpdateAsync(encounter, cancellationToken);

        return encounter.Id;
    }
}
