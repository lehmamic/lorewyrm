using DmTool.Application.Authorization;
using DmTool.Application.Compendium;
using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Sessions.Commands.ChangeSessionFight;

public sealed class ChangeSessionFightCommandHandler(SessionEditor editor, IAuthorizationPolicy policy)
    : ICommandHandler<ChangeSessionFightCommand, SessionResponse>
{
    public async ValueTask<SessionResponse> Handle(ChangeSessionFightCommand command, CancellationToken cancellationToken)
    {
        FighterState[] states = [.. command.Fighters.Select(ToState)];

        return await editor.EditAsync(
            command.SessionId,
            policy,
            SessionParts.Fight(command.EncounterId),
            (session, now) => session.ChangeFight(
                command.EncounterId, command.Round, command.ActiveFighterId, states, now),
            cancellationToken);
    }

    private static FighterState ToState(FighterData fighter) =>
        new(
            fighter.FighterId,
            fighter.Initiative,
            fighter.MaximumHitPoints,
            fighter.Damage,
            [
                .. fighter.Conditions.Select(condition =>
                    new FighterCondition(CompendiumEntryIds.Parse([condition.EntryId], 1)[0], condition.Level)),
            ],
            fighter.IsOut);
}
