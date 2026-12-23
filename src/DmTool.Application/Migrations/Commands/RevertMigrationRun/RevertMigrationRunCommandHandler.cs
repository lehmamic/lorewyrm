using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Migrations.Commands.RevertMigrationRun;

public sealed class RevertMigrationRunCommandHandler(
    IMigrationRunRepository runs,
    MigrationRunResponses responses,
    ICurrentUser currentUser,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<RevertMigrationRunCommand, MigrationRunResponse>
{
    public async ValueTask<MigrationRunResponse> Handle(
        RevertMigrationRunCommand command, CancellationToken cancellationToken)
    {
        policy.EnsureAdministrator();
        var run = await runs.FindByIdAsync(command.RunId, cancellationToken)
            ?? throw new ResourceNotFoundException("migration run");

        run.TakeBack(currentUser.Id, clock.GetCurrentInstant());
        try
        {
            // Before the run, because the dispatcher may finish it at once and set the expiry again
            await runs.SetExpiryAsync(run.Id, null, cancellationToken);
            await runs.UpdateAsync(run, cancellationToken);
        }
        catch
        {
            await runs.SetExpiryAsync(run.Id, run.BackupsUntil, CancellationToken.None);
            throw;
        }

        return (await responses.CreateAsync([run], cancellationToken))[0];
    }
}
