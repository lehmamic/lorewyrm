using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Encounters.Commands.SetEncounterScenes;

public sealed class SetEncounterScenesCommandHandler(
    EncounterEditor editor, EncounterReferences references, IAuthorizationPolicy policy)
    : ICommandHandler<SetEncounterScenesCommand, EncounterResponse>
{
    public async ValueTask<EncounterResponse> Handle(SetEncounterScenesCommand command, CancellationToken cancellationToken) =>
        await editor.EditAsync(
            command.EncounterId,
            policy,
            EncounterParts.Scenes,
            async (encounter, campaign, now) =>
            {
                await references.EnsureScenesAsync(campaign, command.SceneIds.Except(encounter.SceneIds), cancellationToken);
                var available = await references.AvailableScenesAsync(campaign, encounter.SceneIds, cancellationToken);
                // A deleted scene is not shown, so nobody can have meant to remove it.
                encounter.ChangeScenes([.. command.SceneIds, .. encounter.SceneIds.Except(available)], now);
            },
            cancellationToken);
}
