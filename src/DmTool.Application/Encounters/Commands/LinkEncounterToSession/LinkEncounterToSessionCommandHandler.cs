using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Encounters.Commands.LinkEncounterToSession;

public sealed class LinkEncounterToSessionCommandHandler(EncounterEditor editor, EncounterReferences references, IAuthorizationPolicy policy)
    : ICommandHandler<LinkEncounterToSessionCommand, EncounterResponse>
{
    public async ValueTask<EncounterResponse> Handle(LinkEncounterToSessionCommand command, CancellationToken cancellationToken) =>
        await editor.EditAsync(
            command.EncounterId,
            policy,
            EncounterParts.Session,
            async (encounter, campaign, now) =>
            {
                if (command.SessionId != encounter.SessionId)
                {
                    await references.EnsureSessionAsync(campaign, command.SessionId, cancellationToken);
                }

                encounter.LinkSession(command.SessionId, now);
            },
            cancellationToken);
}
