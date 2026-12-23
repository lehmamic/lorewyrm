using DmTool.Application.Authorization;
using DmTool.Application.Compendium;
using DmTool.Domain.Compendium;
using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Sessions.Commands.ChangeSessionFight;

public sealed class ChangeSessionFightCommandHandler(
    SessionEditor editor, EntryReplacementCatalog replacements, IAuthorizationPolicy policy)
    : ICommandHandler<ChangeSessionFightCommand, SessionResponse>
{
    public async ValueTask<SessionResponse> Handle(ChangeSessionFightCommand command, CancellationToken cancellationToken)
    {
        var states = new List<FighterState>(command.Fighters.Count);
        foreach (var fighter in command.Fighters)
        {
            states.Add(await ToStateAsync(fighter, cancellationToken));
        }

        return await editor.EditAsync(
            command.SessionId,
            policy,
            SessionParts.Fight(command.EncounterId),
            (session, now) => session.ChangeFight(
                command.EncounterId, command.Round, command.ActiveFighterId, states, now),
            cancellationToken);
    }

    private async Task<FighterState> ToStateAsync(FighterData fighter, CancellationToken cancellationToken)
    {
        var conditions = new List<FighterCondition>(fighter.Conditions.Count);
        var renamed = new HashSet<CompendiumEntryId>();
        foreach (var condition in fighter.Conditions)
        {
            var sent = CompendiumEntryIds.Parse([condition.EntryId], 1)[0];
            var id = (await replacements.LoadAsync(sent.SystemId, plugin: null, cancellationToken)).Resolve(sent);
            if (id != sent && !renamed.Add(id))
            {
                continue;
            }

            conditions.Add(new FighterCondition(id, condition.Level));
        }

        return new FighterState(
            fighter.FighterId,
            fighter.Initiative,
            fighter.MaximumHitPoints,
            fighter.Damage,
            conditions,
            fighter.IsOut);
    }
}
