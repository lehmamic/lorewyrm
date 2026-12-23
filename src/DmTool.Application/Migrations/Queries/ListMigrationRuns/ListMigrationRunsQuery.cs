using Mediator;

namespace DmTool.Application.Migrations.Queries.ListMigrationRuns;

public sealed record ListMigrationRunsQuery : IQuery<IReadOnlyList<MigrationRunResponse>>;
