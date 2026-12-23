using DmTool.Domain.Migrations;
using Mediator;

namespace DmTool.Application.Migrations.Commands.RevertMigrationRun;

public sealed record RevertMigrationRunCommand(MigrationRunId RunId) : ICommand<MigrationRunResponse>;
