using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Migrations;
using Mediator;

namespace DmTool.Application.Migrations.Commands.ExecuteMigrationRun;

[AllowWithoutResourceAuthorization("Goes on with a stored run in the background and without a user; it returns no content.")]
public sealed class ExecuteMigrationRunCommandHandler(
    IMigrationRunRepository runs,
    MigrationRunExecutor executor,
    ReplacementRunExecutor replacementExecutor,
    MigrationRunReverter reverter)
    : ICommandHandler<ExecuteMigrationRunCommand>
{
    public async ValueTask<Unit> Handle(ExecuteMigrationRunCommand command, CancellationToken cancellationToken)
    {
        if (await runs.FindByIdAsync(command.RunId, cancellationToken) is { } run)
        {
            if (run.IsMigrating && run.ReplacesEntries)
            {
                await replacementExecutor.ExecuteAsync(run, cancellationToken);
            }
            else if (run.IsMigrating)
            {
                await executor.ExecuteAsync(run, cancellationToken);
            }
            else if (run.Status == MigrationRunStatus.Reverting)
            {
                await reverter.RevertAsync(run, cancellationToken);
            }
        }

        return Unit.Value;
    }
}
