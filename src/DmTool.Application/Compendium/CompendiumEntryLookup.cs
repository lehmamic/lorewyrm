using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;

namespace DmTool.Application.Compendium;

public sealed class CompendiumEntryLookup(ICompendiumRepository compendium, EntryReplacementCatalog catalog)
{
    internal async Task<IReadOnlyDictionary<CompendiumEntryId, CompendiumEntry>> FindAsync(
        IReadOnlyCollection<CompendiumEntryId> ids, CancellationToken cancellationToken, RulePlugin? plugin = null)
    {
        var found = new Dictionary<CompendiumEntryId, CompendiumEntry>();
        if (ids.Count == 0)
        {
            return found;
        }

        var targets = new Dictionary<CompendiumEntryId, (CompendiumEntryId Id, EntryReplacements Replacements)>();
        foreach (var id in ids.Distinct())
        {
            var replacements = await catalog.LoadAsync(id.SystemId, plugin, cancellationToken);
            targets[id] = (replacements.Resolve(id), replacements);
        }

        var stored = (await compendium.FindByIdsAsync(
                [.. targets.Keys.Union(targets.Values.Select(target => target.Id))], cancellationToken))
            .ToDictionary(entry => entry.Id);

        foreach (var (id, target) in targets)
        {
            if (stored.TryGetValue(target.Id, out var entry) || stored.TryGetValue(id, out entry))
            {
                found[id] = Rewrite(entry, target.Replacements);
            }
        }

        return found;
    }

    internal async Task<IReadOnlyList<CompendiumEntry>> RewriteAsync(
        IReadOnlyList<CompendiumEntry> entries, CancellationToken cancellationToken)
    {
        var rewritten = new List<CompendiumEntry>(entries.Count);
        foreach (var entry in entries)
        {
            rewritten.Add(Rewrite(entry, await catalog.LoadAsync(entry.SystemId, plugin: null, cancellationToken)));
        }

        return rewritten;
    }

    private static CompendiumEntry Rewrite(CompendiumEntry entry, EntryReplacements replacements) =>
        replacements.IsEmpty
            ? entry
            : new CompendiumEntry(
                entry.Id, [.. entry.Layers.Select(layer => layer with { Rules = replacements.InJson(layer.Rules) })]);
}
