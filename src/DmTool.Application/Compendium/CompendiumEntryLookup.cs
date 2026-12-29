using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Compendium;

public sealed class CompendiumEntryLookup(ICompendiumEntryReader compendium, EntryReplacementCatalog catalog)
{
    internal ICompendiumEntryReader Stored => compendium;

    internal Task<EntryReplacements> LoadReplacementsAsync(
        RuleSystemId systemId, RulePlugin? plugin, CancellationToken cancellationToken) =>
        catalog.LoadAsync(systemId, plugin, cancellationToken);

    internal async Task<IReadOnlyDictionary<CompendiumEntryId, CompendiumEntry>> FindStoredAsync(
        IReadOnlyCollection<CompendiumEntryId> ids, CancellationToken cancellationToken) =>
        (await compendium.FindByIdsAsync([.. ids.Distinct()], cancellationToken)).ToDictionary(entry => entry.Id);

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
                found[id] = target.Replacements.InEntry(entry);
            }
        }

        return found;
    }

    internal async Task<IReadOnlyDictionary<CompendiumEntryId, RenamedEntry>> FindRenamedAsync(
        IReadOnlyCollection<CompendiumEntryId> ids, CancellationToken cancellationToken)
    {
        var targets = new Dictionary<CompendiumEntryId, (CompendiumEntryId Id, CompendiumEntryId[] Former)>();
        foreach (var id in ids)
        {
            var replacements = await catalog.LoadAsync(id.SystemId, plugin: null, cancellationToken);
            var target = replacements.Resolve(id);
            CompendiumEntryId[] former = [.. replacements.ReplacedBy(target).Select(CompendiumEntryId.From)];
            if (former.Length > 0)
            {
                targets[id] = (target, former);
            }
        }

        if (targets.Count == 0)
        {
            return new Dictionary<CompendiumEntryId, RenamedEntry>();
        }

        var stored = (await compendium.FindByIdsAsync(
                [.. targets.Values.SelectMany(target => target.Former.Prepend(target.Id)).Distinct()], cancellationToken))
            .ToDictionary(entry => entry.Id);

        return targets
            .Where(target => stored.ContainsKey(target.Value.Id))
            .ToDictionary(
                target => target.Key,
                target => new RenamedEntry(
                    stored[target.Value.Id],
                    [.. target.Value.Former.Select(id => stored.GetValueOrDefault(id)).OfType<CompendiumEntry>()]));
    }

    internal async Task<IReadOnlyList<CompendiumEntry>> RewriteAsync(
        IReadOnlyList<CompendiumEntry> entries, CancellationToken cancellationToken)
    {
        var rewritten = new List<CompendiumEntry>(entries.Count);
        foreach (var entry in entries)
        {
            rewritten.Add((await catalog.LoadAsync(entry.SystemId, plugin: null, cancellationToken)).InEntry(entry));
        }

        return rewritten;
    }
}
