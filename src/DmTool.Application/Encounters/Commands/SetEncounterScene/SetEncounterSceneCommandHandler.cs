using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Encounters.Commands.SetEncounterScene;

public sealed class SetEncounterSceneCommandHandler(
    EncounterEditor editor, EncounterReferences references, IAuthorizationPolicy policy)
    : ICommandHandler<SetEncounterSceneCommand, EncounterResponse>
{
    public async ValueTask<EncounterResponse> Handle(SetEncounterSceneCommand command, CancellationToken cancellationToken) =>
        await editor.EditAsync(
            command.EncounterId,
            policy,
            EncounterParts.None,
            async (encounter, campaign, now) =>
            {
                if (!command.IsAssigned)
                {
                    encounter.UnassignScene(command.SceneId, now);
                    return;
                }

                if (!encounter.SceneIds.Contains(command.SceneId))
                {
                    await references.EnsureScenesAsync(campaign, [command.SceneId], cancellationToken);
                }

                encounter.AssignScene(command.SceneId, now);
            },
            cancellationToken);
}
