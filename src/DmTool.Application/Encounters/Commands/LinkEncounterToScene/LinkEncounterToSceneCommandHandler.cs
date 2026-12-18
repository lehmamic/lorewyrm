using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Encounters.Commands.LinkEncounterToScene;

public sealed class LinkEncounterToSceneCommandHandler(EncounterEditor editor, EncounterReferences references, IAuthorizationPolicy policy)
    : ICommandHandler<LinkEncounterToSceneCommand, EncounterResponse>
{
    public async ValueTask<EncounterResponse> Handle(LinkEncounterToSceneCommand command, CancellationToken cancellationToken) =>
        await editor.EditAsync(
            command.EncounterId,
            policy,
            EncounterParts.Scene,
            async (encounter, campaign, now) =>
            {
                if (command.SceneId != encounter.SceneId)
                {
                    await references.EnsureSceneAsync(campaign, command.SceneId, cancellationToken);
                }

                encounter.LinkScene(command.SceneId, now);
            },
            cancellationToken);
}
