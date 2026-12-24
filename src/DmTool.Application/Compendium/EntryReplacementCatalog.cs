using System.Collections.Concurrent;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Compendium;

public sealed class EntryReplacementCatalog(ICompendiumEntryReader compendium, IRulePluginRepository plugins)
{
    private readonly ConcurrentDictionary<RuleSystemId, CompendiumReplacements> _stored = new();
    private readonly ConcurrentDictionary<(RuleSystemId, string?), EntryReplacements> _built = new();
    private readonly ConcurrentDictionary<RuleSystemId, IReadOnlyList<RemovedRulePlugin>> _removed = new();

    internal async Task<EntryReplacements> LoadAsync(
        RuleSystemId systemId, RulePlugin? plugin, CancellationToken cancellationToken)
    {
        var key = (systemId, plugin?.ContentHash);
        if (_built.TryGetValue(key, out var known))
        {
            return known;
        }

        if (!_stored.TryGetValue(systemId, out var stored))
        {
            stored = _stored[systemId] = await compendium.ListReplacementsAsync(systemId, [], cancellationToken);
        }

        var claims = stored.Claims;
        var active = stored.Active;
        if (plugin?.Manifest.SystemId == systemId)
        {
            var pack = PluginPackEntrySource.Of(plugin);
            ReplacementClaim[] packClaims = [.. pack.Claims, .. await ListFormerClaimsAsync(plugin, cancellationToken)];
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

        return _built[key] = EntryReplacements.Of(claims, active);
    }

    internal void Invalidate()
    {
        _stored.Clear();
        _built.Clear();
        _removed.Clear();
    }

    private async Task<IEnumerable<ReplacementClaim>> ListFormerClaimsAsync(
        RulePlugin plugin, CancellationToken cancellationToken)
    {
        var (systemId, version) = (plugin.Manifest.SystemId, plugin.Manifest.Version);
        var installed = await plugins.ListBySystemAsync(systemId, cancellationToken);
        if (!_removed.TryGetValue(systemId, out var removed))
        {
            removed = _removed[systemId] = await plugins.ListRemovedWithClaimsAsync(systemId, cancellationToken);
        }

        return installed
            .Where(former => former.Manifest.Version < version)
            .SelectMany(former => PluginPackEntrySource.Of(former).Claims)
            .Select(claim => claim with { IsActive = false })
            .Concat(removed.Where(former => former.Id.Version < version).SelectMany(former => former.Claims));
    }
}
