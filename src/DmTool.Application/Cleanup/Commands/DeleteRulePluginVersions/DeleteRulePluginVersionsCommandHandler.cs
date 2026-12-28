using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Compendium;
using DmTool.Application.RulePlugins;
using DmTool.Domain.RulePlugins;
using Mediator;
using Microsoft.Extensions.Logging;
using NodaTime;

namespace DmTool.Application.Cleanup.Commands.DeleteRulePluginVersions;

public sealed partial class DeleteRulePluginVersionsCommandHandler(
    IRulePluginRepository plugins,
    RulePluginUsage usage,
    ICleanupJournal journal,
    EntryReplacementCatalog catalog,
    FacetRefresh facets,
    ContentPackWriteLock writeLock,
    ICurrentUser currentUser,
    IAuthorizationPolicy policy,
    IClock clock,
    ILogger<DeleteRulePluginVersionsCommandHandler> logger)
    : ICommandHandler<DeleteRulePluginVersionsCommand, CleanupResponse>
{
    public async ValueTask<CleanupResponse> Handle(
        DeleteRulePluginVersionsCommand command, CancellationToken cancellationToken)
    {
        policy.EnsureAdministrator();

        using var held = await writeLock.AcquireAsync(cancellationToken);
        var installed = (await plugins.ListAsync(cancellationToken)).ToList();
        var used = await usage.LoadAsync(cancellationToken);
        var ids = command.Ids.ToHashSet(StringComparer.Ordinal);
        RulePlugin[] wanted =
        [
            .. installed.Where(plugin => ids.Contains(plugin.Id.Value)).OrderBy(plugin => plugin.Manifest.Version),
        ];

        var cleanup = StartedCleanup.Now(currentUser, clock);
        var deleted = new List<RulePlugin>();
        foreach (var plugin in wanted)
        {
            if (used.UseOf(plugin, installed) != PluginVersionUse.None)
            {
                continue;
            }

            await journal.AddAsync(cleanup, new CleanedUpPlugin(plugin), cancellationToken);
            await plugins.RemoveAsync(
                RemovedRulePlugin.CleanedUp(plugin, PluginPackEntrySource.Of(plugin).Claims, cleanup.StartedAt),
                cancellationToken);
            LogDeleted(plugin.Id.Value, cleanup.AdministratorId, cleanup.Id.Value);
            installed.Remove(plugin);
            deleted.Add(plugin);
        }

        catalog.Invalidate();
        foreach (var systemId in deleted.Select(plugin => plugin.Manifest.SystemId).Distinct())
        {
            await facets.RunAsync(systemId, cancellationToken);
        }

        return CleanupResponse.Of(cleanup, deleted.Count, wanted.Length - deleted.Count);
    }

    [LoggerMessage(
        Level = LogLevel.Information,
        Message = "The rule plugin {PluginId} was deleted by {AdministratorId} in the cleanup {CleanupId}.")]
    private partial void LogDeleted(string pluginId, Guid administratorId, Guid cleanupId);
}
