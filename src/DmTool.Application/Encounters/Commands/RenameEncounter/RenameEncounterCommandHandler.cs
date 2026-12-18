using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Encounters.Commands.RenameEncounter;

public sealed class RenameEncounterCommandHandler(EncounterEditor editor, IAuthorizationPolicy policy)
    : ICommandHandler<RenameEncounterCommand, EncounterResponse>
{
    public async ValueTask<EncounterResponse> Handle(RenameEncounterCommand command, CancellationToken cancellationToken) =>
        await editor.EditAsync(
            command.EncounterId,
            policy,
            EncounterParts.Title,
            (encounter, now) => encounter.Rename(command.Title, now),
            cancellationToken);
}
