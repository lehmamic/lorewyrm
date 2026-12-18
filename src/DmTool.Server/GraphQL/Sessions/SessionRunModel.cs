using DmTool.Application.Sessions;

namespace DmTool.Server.GraphQL.Sessions;

[GraphQLName("SessionRun")]
public sealed record SessionRunModel(
    [property: GraphQLDescription("The scenes the group played and the improvised notes, oldest first.")]
    IReadOnlyList<SessionPathStepModel> Path,
    string Notes,
    IReadOnlyList<SessionFightModel> Fights)
{
    public static SessionRunModel From(SessionRunResponse run) =>
        new(
            [.. run.Path.Select(SessionPathStepModel.From)],
            run.Notes,
            [.. run.Fights.Select(SessionFightModel.From)]);
}
