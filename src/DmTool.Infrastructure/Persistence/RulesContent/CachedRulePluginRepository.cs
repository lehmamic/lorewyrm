using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using DmTool.Infrastructure.Persistence.RulePlugins;

namespace DmTool.Infrastructure.Persistence.RulesContent;

internal sealed class CachedRulePluginRepository(MongoRulePluginRepository stored, RulesContentCache cache) : IRulePluginRepository
{
    public async Task<RulePlugin?> FindByIdAsync(RulePluginId id, CancellationToken cancellationToken) =>
        (await ListAsync(cancellationToken)).SingleOrDefault(plugin => plugin.Id == id);

    public Task<IReadOnlyList<RulePlugin>> ListAsync(CancellationToken cancellationToken) =>
        cache.GetAsync(ContentKey.Of("plugins"), stored.ListAsync, cancellationToken);

    public async Task<IReadOnlyList<RulePlugin>> ListBySystemAsync(RuleSystemId systemId, CancellationToken cancellationToken) =>
        [.. (await ListAsync(cancellationToken)).Where(plugin => plugin.Manifest.SystemId == systemId)];

    public async Task<IReadOnlyList<InstalledRulePlugin>> ListInstalledAsync(CancellationToken cancellationToken) =>
    [
        .. (await ListAsync(cancellationToken)).Select(plugin => new InstalledRulePlugin(
            plugin.Manifest.SystemId, plugin.Manifest.Version, plugin.Manifest.Api)),
    ];

    public Task AddAsync(RulePlugin plugin, CancellationToken cancellationToken) =>
        cache.ChangeAsync(() => stored.AddAsync(plugin, cancellationToken));

    public Task ReplaceAsync(RulePlugin plugin, CancellationToken cancellationToken) =>
        cache.ChangeAsync(() => stored.ReplaceAsync(plugin, cancellationToken));

    public Task<RemovedRulePlugin?> FindRemovedAsync(RulePluginId id, CancellationToken cancellationToken) =>
        cache.GetAsync(ContentKey.Of("removedPlugin", id.Value), token => stored.FindRemovedAsync(id, token), cancellationToken);

    public Task<IReadOnlyList<RemovedRulePlugin>> ListRemovedWithClaimsAsync(
        RuleSystemId systemId, CancellationToken cancellationToken) =>
        cache.GetAsync(
            ContentKey.Of("removedPluginsWithClaims", systemId.Value),
            token => stored.ListRemovedWithClaimsAsync(systemId, token),
            cancellationToken);

    public Task RemoveAsync(RemovedRulePlugin removed, CancellationToken cancellationToken) =>
        cache.ChangeAsync(() => stored.RemoveAsync(removed, cancellationToken));

    public Task RestoreAsync(RulePlugin plugin, CancellationToken cancellationToken) =>
        cache.ChangeAsync(() => stored.RestoreAsync(plugin, cancellationToken));
}
