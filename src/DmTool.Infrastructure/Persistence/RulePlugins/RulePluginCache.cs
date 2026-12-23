using System.Collections.Concurrent;
using DmTool.Domain.RulePlugins;

namespace DmTool.Infrastructure.Persistence.RulePlugins;

internal sealed class RulePluginCache
{
    private readonly ConcurrentDictionary<string, RulePlugin> _plugins = new(StringComparer.Ordinal);

    public RulePlugin? Find(string id, string contentHash) =>
        _plugins.TryGetValue(id, out var plugin) && plugin.ContentHash == contentHash ? plugin : null;

    public void Keep(RulePlugin plugin) => _plugins[plugin.Id.Value] = plugin;

    public void Remove(string id) => _plugins.TryRemove(id, out _);
}
