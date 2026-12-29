using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Migrations.Queries.ListMigrationRuns;

public sealed class ListMigrationRunsQueryHandler(
    IMigrationRunRepository runs, MigrationRunResponses responses, IAuthorizationPolicy policy)
    : IQueryHandler<ListMigrationRunsQuery, IReadOnlyList<MigrationRunResponse>>
{
    public async ValueTask<IReadOnlyList<MigrationRunResponse>> Handle(
        ListMigrationRunsQuery query, CancellationToken cancellationToken)
    {
        policy.EnsureAdministrator();

        var limit = Math.Clamp(query.Limit, 1, ListMigrationRunsQuery.MaxLimit);

        return await responses.CreateAsync(await runs.ListNewestAsync(limit, cancellationToken), cancellationToken);
    }
}
