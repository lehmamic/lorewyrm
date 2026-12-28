using DmTool.Domain.Encounters;
using DmTool.Domain.Sessions;

namespace DmTool.Application.Sessions;

internal static class SessionParts
{
    public static IEnumerable<object?> None(Session session) => [];

    public static IEnumerable<object?> Title(Session session) => [session.Title];

    public static IEnumerable<object?> Schedule(Session session) => [session.Status, session.Date];

    public static IEnumerable<object?> ScheduleAndProposals(Session session) =>
        [.. Schedule(session), .. session.Proposals.Select(proposal => (object?)proposal.Id)];

    public static IEnumerable<object?> Scenes(Session session) =>
        [session.Plan.Value.StartSceneId, .. session.Plan.Value.ExpectedSceneIds.Select(id => (object?)id)];

    public static IEnumerable<object?> PrepTasks(Session session) => session.Plan.Value.PrepTasks;

    public static IEnumerable<object?> GuestWorld(Session session) => [session.Plan.Value.GuestWorldId];

    public static IEnumerable<object?> Path(Session session) => session.Run.Value.Path;

    public static IEnumerable<object?> Notes(Session session) => [session.Run.Value.Notes];

    public static SessionPart Fight(EncounterId encounterId) =>
        session => session.Run.Value.FindFight(encounterId) is { } fight
            ?
            [
                fight.Round,
                fight.ActiveFighterId,
                fight.EndedAt,
                .. fight.Fighters.SelectMany(fighter => fighter.Conditions
                    .Prepend((object)(fighter with { Conditions = [], MaximumHitPoints = OwnMaximum(fighter) }))),
            ]
            : [];

    // The maximum of a stat block changes while others change the fight, and they never overwrite it.
    private static int? OwnMaximum(Fighter fighter) => fighter.LiveNpcId is null ? fighter.MaximumHitPoints : null;
}
