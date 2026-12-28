using DmTool.Application.Sessions;

namespace DmTool.Server.GraphQL.Sessions;

[GraphQLName("SessionRun")]
public sealed record SessionRunModel(
    [property: GraphQLDescription("The scenes the group played and the improvised notes, oldest first.")]
    IReadOnlyList<SessionPathStepModel> Path,
    string Notes,
    IReadOnlyList<SessionFightModel> Fights,
    [property: GraphQLDescription("The NPCs added to scenes for this session, without deleted ones.")]
    IReadOnlyList<SessionNpcModel> Npcs)
{
    public static SessionRunModel From(SessionRunResponse run) =>
        new(
            [.. run.Path.Select(SessionPathStepModel.From)],
            run.Notes,
            [.. run.Fights.Select(SessionFightModel.From)],
            [.. run.Npcs.Select(SessionNpcModel.From)]);
}
