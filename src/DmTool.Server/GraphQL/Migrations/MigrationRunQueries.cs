using DmTool.Application.Authorization;
using DmTool.Application.Migrations.Queries.GetMigrationRun;
using DmTool.Application.Migrations.Queries.ListMigrationRuns;
using DmTool.Domain.Migrations;
using Mediator;

namespace DmTool.Server.GraphQL.Migrations;

[ExtendObjectType<Query>]
internal static partial class MigrationRunQueries
{
    [GraphQLDescription("The newest migration runs of characters and stat blocks. Only for administrators.")]
    public static async Task<IReadOnlyList<MigrationRunModel>> GetMigrationRunsAsync(
        [Service] IMediator mediator,
        CancellationToken cancellationToken,
        [GraphQLDescription("At most 500. Ask for one more than you show to know whether there are more.")]
        int first = ListMigrationRunsQuery.DefaultLimit) =>
        [.. (await mediator.Send(new ListMigrationRunsQuery(first), cancellationToken)).Select(MigrationRunModel.From)];

    [GraphQLDescription("One migration run. Only for administrators.")]
    public static async Task<MigrationRunDetailModel?> GetMigrationRunAsync(
        [ID("MigrationRun")] MigrationRunId id, [Service] IMediator mediator, CancellationToken cancellationToken)
    {
        try
        {
            return MigrationRunDetailModel.From(await mediator.Send(new GetMigrationRunQuery(id), cancellationToken));
        }
        catch (ResourceNotFoundException)
        {
            return null;
        }
    }
}
