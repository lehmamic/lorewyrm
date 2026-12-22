using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Encounters.Commands.SetEncounterPlayed;

public sealed class SetEncounterPlayedCommandHandler(EncounterEditor editor, IAuthorizationPolicy policy)
    : ICommandHandler<SetEncounterPlayedCommand, EncounterResponse>
{
    public async ValueTask<EncounterResponse> Handle(SetEncounterPlayedCommand command, CancellationToken cancellationToken) =>
        await editor.EditAsync(
            command.EncounterId,
            policy,
            EncounterParts.Played,
            (encounter, now) =>
            {
                if (command.IsPlayed)
                {
                    encounter.MarkPlayed(now, now);
                }
                else
                {
                    encounter.MarkUnplayed(now);
                }
            },
            cancellationToken);
}
