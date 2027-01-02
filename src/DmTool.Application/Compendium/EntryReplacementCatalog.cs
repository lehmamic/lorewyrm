using System.Collections.Concurrent;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Compendium;

public sealed class EntryReplacementCatalog(ICompendiumEntryReader compendium, IRulePluginRepository plugins)
{
    private Cache _cache = new();

    internal async Task<EntryReplacements> LoadAsync(
        RuleSystemId systemId, RulePlugin? plugin, CancellationToken cancellationToken)
    {
        // A load that an invalidation overtakes fills only the cache that was dropped.
        var cache = Volatile.Read(ref _cache);
        var key = (systemId, plugin?.ContentHash);
        if (cache.Built.TryGetValue(key, out var known))
        {
            return known;
        }

        if (!cache.Stored.TryGetValue(systemId, out var stored))
        {
            stored = cache.Stored[systemId] = await compendium.ListReplacementsAsync(systemId, [], cancellationToken);
        }

        var claims = stored.Claims;
        var active = stored.Active;
        if (plugin?.Manifest.SystemId == systemId)
        {
            var pack = PluginPackEntrySource.Of(plugin);
            ReplacementClaim[] packClaims = [.. pack.Claims, .. await ListFormerClaimsAsync(cache, plugin, cancellationToken)];
            if (packClaims.Length > 0)
            {
                var both = await compendium.ListReplacementsAsync(
                    systemId, [.. packClaims.Select(claim => claim.Replaces).Distinct()], cancellationToken);
                claims = [.. both.Claims, .. packClaims];
                active = both.Active;
            }

            if (claims.Count > 0)
            {
                active = active.Concat(pack.EntryIds).ToHashSet();
            }
        }

        return cache.Built[key] = EntryReplacements.Of(claims, active);
    }

    internal void Invalidate() => Volatile.Write(ref _cache, new Cache());

    private async Task<IEnumerable<ReplacementClaim>> ListFormerClaimsAsync(
        Cache cache, RulePlugin plugin, CancellationToken cancellationToken)
    {
        var (systemId, version) = (plugin.Manifest.SystemId, plugin.Manifest.Version);
        var installed = await plugins.ListBySystemAsync(systemId, cancellationToken);
        if (!cache.Removed.TryGetValue(systemId, out var removed))
        {
            removed = cache.Removed[systemId] = await plugins.ListRemovedWithClaimsAsync(systemId, cancellationToken);
        }

        return installed
            .Where(former => former.Manifest.Version < version)
            .SelectMany(former => PluginPackEntrySource.Of(former).Claims)
            .Select(claim => claim with { IsActive = false })
            .Concat(removed.Where(former => former.Id.Version < version).SelectMany(former => former.Claims));
    }

    private sealed class Cache
    {
        public ConcurrentDictionary<RuleSystemId, CompendiumReplacements> Stored { get; } = new();

        public ConcurrentDictionary<(RuleSystemId, string?), EntryReplacements> Built { get; } = new();

        public ConcurrentDictionary<RuleSystemId, IReadOnlyList<RemovedRulePlugin>> Removed { get; } = new();
    }
}
