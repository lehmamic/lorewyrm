using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Tests;

internal sealed class InMemoryRulePluginRepository : IRulePluginRepository
{
    private readonly List<RulePlugin> _plugins = [];
    private readonly Dictionary<RulePluginId, RemovedRulePlugin> _removed = [];

    public int AddCount { get; private set; }

    public bool FailsToAdd { get; set; }

    public RulePluginId? FailsToRemove { get; set; }

    public IReadOnlyCollection<RemovedRulePlugin> Removed => _removed.Values;

    public RulePlugin Seed(RulePlugin plugin)
    {
        _plugins.Add(plugin);
        return plugin;
    }

    public Task<RulePlugin?> FindByIdAsync(RulePluginId id, CancellationToken cancellationToken) =>
        Task.FromResult(_plugins.FirstOrDefault(plugin => plugin.Id == id));

    public Task<IReadOnlyList<RulePlugin>> ListAsync(CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<RulePlugin>>([.. _plugins]);

    public Task<IReadOnlyList<RulePlugin>> ListBySystemAsync(RuleSystemId systemId, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<RulePlugin>>([.. _plugins.Where(plugin => plugin.Manifest.SystemId == systemId)]);

    public Task<IReadOnlyList<InstalledRulePlugin>> ListInstalledAsync(CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<InstalledRulePlugin>>(
        [
            .. _plugins.Select(plugin => new InstalledRulePlugin(
                plugin.Manifest.SystemId, plugin.Manifest.Version, plugin.Manifest.Api)),
        ]);

    public Task AddAsync(RulePlugin plugin, CancellationToken cancellationToken)
    {
        if (FailsToAdd)
        {
            throw new InvalidOperationException("The database is gone.");
        }

        _plugins.Add(plugin);
        AddCount++;
        return Task.CompletedTask;
    }

    public Task<RemovedRulePlugin?> FindRemovedAsync(RulePluginId id, CancellationToken cancellationToken) =>
        Task.FromResult(_removed.GetValueOrDefault(id));

    public Task<IReadOnlyList<RemovedRulePlugin>> ListRemovedWithClaimsAsync(
        RuleSystemId systemId, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<RemovedRulePlugin>>(
        [
            .. _removed.Values.Where(removed =>
                removed.Id == RulePluginId.For(systemId, removed.Id.Version) && removed.Claims.Count > 0),
        ]);

    public Task RemoveAsync(RemovedRulePlugin removed, CancellationToken cancellationToken)
    {
        if (removed.Id == FailsToRemove)
        {
            throw new InvalidOperationException("The database is gone.");
        }

        _removed[removed.Id] = removed;
        _plugins.RemoveAll(plugin => plugin.Id == removed.Id);
        return Task.CompletedTask;
    }

    public Task RestoreAsync(RulePlugin plugin, CancellationToken cancellationToken)
    {
        if (_plugins.All(installed => installed.Id != plugin.Id))
        {
            _plugins.Add(plugin);
        }

        _removed.Remove(plugin.Id);
        return Task.CompletedTask;
    }

    public Task ReplaceAsync(RulePlugin plugin, CancellationToken cancellationToken)
    {
        _plugins[_plugins.FindIndex(installed => installed.Id == plugin.Id)] = plugin;
        return Task.CompletedTask;
    }
}
