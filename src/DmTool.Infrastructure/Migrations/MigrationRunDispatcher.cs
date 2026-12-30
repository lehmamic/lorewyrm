using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Migrations;
using DmTool.Application.Migrations.Commands.ExecuteMigrationRun;
using DmTool.Application.RulePlugins.Commands.RemoveSupersededRulePlugins;
using DmTool.Domain.Migrations;
using Mediator;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace DmTool.Infrastructure.Migrations;

internal sealed partial class MigrationRunDispatcher(
    IServiceScopeFactory scopes, ILogger<MigrationRunDispatcher> logger) : BackgroundService
{
    private static readonly TimeSpan PollInterval = TimeSpan.FromSeconds(5);

    public async Task DispatchDueAsync(CancellationToken cancellationToken)
    {
        var hasDispatched = false;
        while (await DispatchNextAsync(cancellationToken))
        {
            hasDispatched = true;
        }

        if (hasDispatched)
        {
            await using var scope = scopes.CreateAsyncScope();
            await scope.ServiceProvider.GetRequiredService<ISender>()
                .Send(new RemoveSupersededRulePluginsCommand(), cancellationToken);
        }
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(PollInterval);
        do
        {
            try
            {
                await DispatchDueAsync(stoppingToken);
            }
            catch (Exception exception) when (!stoppingToken.IsCancellationRequested)
            {
                LogDispatchFailed(exception);
            }
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }

    private async Task<bool> DispatchNextAsync(CancellationToken cancellationToken)
    {
        await using var scope = scopes.CreateAsyncScope();
        var runs = scope.ServiceProvider.GetRequiredService<IMigrationRunRepository>();
        if (await runs.ClaimDueAsync(MigrationRuns.Lease, cancellationToken) is not { } run)
        {
            return false;
        }

        try
        {
            await scope.ServiceProvider.GetRequiredService<ISender>()
                .Send(new ExecuteMigrationRunCommand(run.Id), cancellationToken);
            LogDispatched(run.Key, run.Status);
        }
        catch (Exception exception) when (!cancellationToken.IsCancellationRequested)
        {
            LogRunFailed(exception, run.Key);
        }

        return true;
    }

    [LoggerMessage(Level = LogLevel.Error, Message = "Dispatching the migration runs failed.")]
    private partial void LogDispatchFailed(Exception exception);

    [LoggerMessage(Level = LogLevel.Error, Message = "The migration run {Run} stopped; it goes on when its lease has expired.")]
    private partial void LogRunFailed(Exception exception, string run);

    [LoggerMessage(Level = LogLevel.Information, Message = "The migration run {Run} ({Status}) is done.")]
    private partial void LogDispatched(string run, MigrationRunStatus status);
}
