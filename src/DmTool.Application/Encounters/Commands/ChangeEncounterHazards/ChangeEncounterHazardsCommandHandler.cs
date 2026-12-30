using DmTool.Application.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Encounters;
using Mediator;

namespace DmTool.Application.Encounters.Commands.ChangeEncounterHazards;

public sealed class ChangeEncounterHazardsCommandHandler(
    EncounterEditor editor, EncounterReferences references, IAuthorizationPolicy policy)
    : ICommandHandler<ChangeEncounterHazardsCommand, EncounterResponse>
{
    public async ValueTask<EncounterResponse> Handle(ChangeEncounterHazardsCommand command, CancellationToken cancellationToken) =>
        await editor.EditAsync(
            command.EncounterId,
            policy,
            EncounterParts.Hazards,
            async (encounter, campaign, now) => encounter.ChangeHazards(
                await references.ResolveHazardsAsync(campaign, encounter.Hazards, command.Hazards, cancellationToken), now),
            cancellationToken);
}
