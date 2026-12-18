using DmTool.Application.Sessions;

namespace DmTool.Server.GraphQL.Sessions;

[GraphQLName("SessionPlan")]
public sealed record SessionPlanModel(
    SessionSceneModel? StartScene,
    IReadOnlyList<SessionSceneModel> ExpectedScenes,
    IReadOnlyList<PrepTaskModel> PrepTasks,
    [property: GraphQLDescription("The world the session plays in when it is not the world of the campaign.")]
    SessionGuestWorldModel? GuestWorld)
{
    public static SessionPlanModel From(SessionPlanResponse plan) =>
        new(
            plan.StartScene is { } start ? SessionSceneModel.From(start) : null,
            [.. plan.ExpectedScenes.Select(SessionSceneModel.From)],
            [.. plan.PrepTasks.Select(PrepTaskModel.From)],
            plan.GuestWorld is { } world ? SessionGuestWorldModel.From(world) : null);
}
