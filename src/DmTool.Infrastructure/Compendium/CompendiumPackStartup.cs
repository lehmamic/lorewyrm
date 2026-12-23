using System.Diagnostics;
using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Compendium.Commands.ImportContentPack;
using Mediator;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace DmTool.Infrastructure.Compendium;

internal sealed partial class CompendiumPackStartup(
    IServiceScopeFactory scopes,
    IContentPackSource packs,
    ILogger<CompendiumPackStartup> logger)
    : IHostedService
{
    public async Task StartAsync(CancellationToken cancellationToken)
    {
        var available = await packs.ListAsync(cancellationToken);
        if (available.Count == 0)
        {
            return;
        }

        await using var scope = scopes.CreateAsyncScope();
        var sender = scope.ServiceProvider.GetRequiredService<ISender>();

        foreach (var pack in available)
        {
            var watch = Stopwatch.StartNew();
            try
            {
                var result = await sender.Send(new ImportContentPackCommand(pack.Pack, pack.Images), cancellationToken);
                LogImported(
                    result.PackId, result.Version, result.Status, result.Added, result.Changed, result.Unchanged, result.Removed,
                    result.ExtendedIds.Count, watch.Elapsed.TotalMilliseconds);
                foreach (var warning in result.Warnings)
                {
                    LogWarned(warning);
                }
            }
            catch (Exception exception) when (exception is not OperationCanceledException)
            {
                LogImportFailed(exception, pack.Name);
            }
        }
    }

    public Task StopAsync(CancellationToken cancellationToken) => Task.CompletedTask;

    [LoggerMessage(
        Level = LogLevel.Information,
        Message = "Content pack {PackId} {Version}: {Status} ({Added} added, {Changed} changed, {Unchanged} unchanged, {Removed} removed, {Extended} of other packs extended) in {ElapsedMs:F0} ms.")]
    private partial void LogImported(
        string packId,
        string version,
        ImportStatus status,
        int added,
        int changed,
        int unchanged,
        int removed,
        int extended,
        double elapsedMs);

    [LoggerMessage(Level = LogLevel.Warning, Message = "{Warning}")]
    private partial void LogWarned(string warning);

    [LoggerMessage(Level = LogLevel.Error, Message = "The content pack {Pack} could not be imported.")]
    private partial void LogImportFailed(Exception exception, string pack);
}
