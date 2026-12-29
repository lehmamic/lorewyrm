using DmTool.Application.Cleanup;

namespace DmTool.Server.GraphQL.Cleanup;

[GraphQLName("CleanupResult")]
public sealed record CleanupResultModel(
    [property: GraphQLDescription("Pass it to undoCleanup. Null when nothing was deleted.")] Guid? CleanupId,
    int Deleted,
    [property: GraphQLDescription("The number of things that were not deleted, because something uses them.")] int Kept)
{
    public static CleanupResultModel From(CleanupResponse cleanup) => new(cleanup.CleanupId, cleanup.Deleted, cleanup.Kept);
}
