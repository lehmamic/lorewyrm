using Mediator;

namespace DmTool.Application.Migrations.Queries.ListMigrationRuns;

public sealed record ListMigrationRunsQuery(int Limit = ListMigrationRunsQuery.DefaultLimit)
    : IQuery<IReadOnlyList<MigrationRunResponse>>
{
    public const int DefaultLimit = 200;
    public const int MaxLimit = 500;
}
