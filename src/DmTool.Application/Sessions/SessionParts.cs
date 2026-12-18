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
}
