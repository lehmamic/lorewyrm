using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Migrations.Queries.ListMigrationRuns;

public sealed class ListMigrationRunsQueryHandler(
    IMigrationRunRepository runs, MigrationRunResponses responses, IAuthorizationPolicy policy)
    : IQueryHandler<ListMigrationRunsQuery, IReadOnlyList<MigrationRunResponse>>
{
    public const int Limit = 200;

    public async ValueTask<IReadOnlyList<MigrationRunResponse>> Handle(
        ListMigrationRunsQuery query, CancellationToken cancellationToken)
    {
        policy.EnsureAdministrator();

        return await responses.CreateAsync(await runs.ListNewestAsync(Limit, cancellationToken), cancellationToken);
    }
}
