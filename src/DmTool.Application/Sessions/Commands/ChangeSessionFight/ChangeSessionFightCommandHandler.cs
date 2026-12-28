using DmTool.Application.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Sessions.Commands.ChangeSessionFight;

public sealed class ChangeSessionFightCommandHandler(
    SessionEditor editor, CurrentConditions conditions, NpcFightVitals npcVitals, IAuthorizationPolicy policy)
    : ICommandHandler<ChangeSessionFightCommand, SessionResponse>
{
    public async ValueTask<SessionResponse> Handle(ChangeSessionFightCommand command, CancellationToken cancellationToken)
    {
        FighterState[] sent = [.. command.Fighters.Select(ToState)];
        IReadOnlyList<FighterState> states = sent;
        IReadOnlyList<Fighter> before = [];
        CampaignId? campaignId = null;

        return await editor.EditAsync(
            command.SessionId,
            policy,
            SessionParts.Fight(command.EncounterId),
            async (campaign, token) =>
            {
                campaignId = campaign.Id;
                var resolve = await conditions.LoadAsync(
                    campaign, sent.SelectMany(state => state.Conditions ?? []), token);
                states =
                [
                    .. sent.Select(state => state with
                    {
                        Conditions = state.Conditions is { } own ? resolve(own) : null,
                    }),
                ];
            },
            (session, now) =>
            {
                var fight = session.Run.Value.FindFight(command.EncounterId);
                before = fight is null ? [] : [.. fight.Fighters, .. fight.Removed];
                session.ChangeFight(
                    command.EncounterId, command.Round, command.ActiveFighterId, states, command.RemovedFighterIds ?? [], now);
            },
            token => npcVitals.WriteAsync(campaignId!.Value, before, states, token),
            cancellationToken);
    }

    private static FighterState ToState(FighterData fighter) =>
        new(
            fighter.FighterId,
            fighter.Initiative,
            fighter.MaximumHitPoints,
            fighter.Damage,
            fighter.Conditions is { } sent ? CurrentConditions.Parse(sent) : null,
            fighter.IsOut,
            fighter.TemporaryHitPoints);
}
