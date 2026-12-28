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
            EncounterParts.Scenes,
            async (encounter, campaign, now) =>
            {
                var available = await references.AvailableScenesAsync(campaign, encounter.SceneIds, cancellationToken);
                await references.EnsureScenesAsync(
                    campaign, command.SceneId is { } next ? [next] : [], cancellationToken);
                encounter.ReplaceScene(available is [var shown, ..] ? shown : null, command.SceneId, now);
            },
            cancellationToken);
}
