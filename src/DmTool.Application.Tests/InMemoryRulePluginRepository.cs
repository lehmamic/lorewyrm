using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Tests;

internal sealed class InMemoryRulePluginRepository : IRulePluginRepository
{
    private readonly List<RulePlugin> _plugins = [];

    public int AddCount { get; private set; }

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
        _plugins.Add(plugin);
        AddCount++;
        return Task.CompletedTask;
    }

    public Task ReplaceAsync(RulePlugin plugin, CancellationToken cancellationToken)
    {
        _plugins[_plugins.FindIndex(installed => installed.Id == plugin.Id)] = plugin;
        return Task.CompletedTask;
    }
}
