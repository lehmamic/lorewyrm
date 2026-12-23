using DmTool.Domain.Migrations;
using Mediator;

namespace DmTool.Application.Migrations.Commands.ExecuteMigrationRun;

public sealed record ExecuteMigrationRunCommand(MigrationRunId RunId) : ICommand;
