using DmTool.Domain.Migrations;
using Mediator;

namespace DmTool.Application.Migrations.Queries.GetMigrationRun;

public sealed record GetMigrationRunQuery(MigrationRunId RunId) : IQuery<MigrationRunDetailResponse>;
