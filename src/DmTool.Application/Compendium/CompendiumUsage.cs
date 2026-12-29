using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Compendium;

public sealed class CompendiumUsage(
    ICompendiumRepository compendium,
    IBookContentRepository books,
    IContentPackRepository packs,
    IRulePluginRepository plugins,
    CompendiumEntryLookup lookup,
    EntryReferenceScanner scanner,
    ICompendiumSourceAccess sourceAccess)
{
    internal async Task<UsedContent> LoadAsync(string locale, CancellationToken cancellationToken)
    {
        var access = await sourceAccess.GetAsync(campaignId: null, SourceScope.Reader, cancellationToken);
        var entries = await compendium.ListWithRemovedLayersAsync(cancellationToken);
        var installed = await packs.ListAsync(cancellationToken);
        var removed = RemovedContent.Of(entries, installed, access, locale);
        var systems = entries.ToLookup(entry => entry.SystemId);

        var replacements = new Dictionary<RuleSystemId, EntryReplacements>();
        foreach (var system in systems)
        {
            replacements[system.Key] = await lookup.LoadReplacementsAsync(system.Key, plugin: null, cancellationToken);
        }

        var subjectsById = entries
            .SelectMany(entry => WithFormerIds(entry, replacements[entry.SystemId]))
            .ToLookup(alias => alias.Id, alias => alias.EntryId, StringComparer.Ordinal);
        var whole = entries.Where(entry => entry.IsRemoved).Select(entry => entry.Id.Value).ToHashSet(StringComparer.Ordinal);
        var hits = await scanner.ScanAsync(subjectsById.Select(alias => alias.Key).ToHashSet(StringComparer.Ordinal), cancellationToken)
            .ToArrayAsync(cancellationToken);
        // What a backup brings back still resolves by a replacement or an active layer.
        var objects = hits
            .Where(hit => !hit.IsBackup || !replacements.Values.Any(system => IsReplaced(hit.EntryId, system)))
            .SelectMany(hit => subjectsById[hit.EntryId], (hit, entryId) => hit with { EntryId = entryId })
            .Where(hit => !hit.IsBackup || whole.Contains(hit.EntryId))
            .DistinctBy(hit => (hit.EntryId, hit.Place, hit.Kind, hit.Id))
            .ToLookup(hit => hit.EntryId, StringComparer.Ordinal);

        var contents = new List<(string EntryId, ReferencingContentResponse Content)>();
        foreach (var system in systems)
        {
            contents.AddRange(await FindContentsAsync(
                system.Key,
                [.. system.Where(entry => entry.IsRemoved)],
                replacements[system.Key],
                id => objects.Contains(id),
                access,
                locale,
                cancellationToken));
        }

        return new UsedContent(
            removed,
            entries.ToDictionary(entry => entry.Id.Value, StringComparer.Ordinal),
            objects,
            contents.ToLookup(found => found.EntryId, found => found.Content, StringComparer.Ordinal),
            await NameChoicesAsync(replacements.Values, access, locale, cancellationToken),
            await FindPacksWithActiveEntriesAsync(removed, cancellationToken));
    }

    private async Task<IEnumerable<(string EntryId, ReferencingContentResponse Content)>> FindContentsAsync(
        RuleSystemId systemId,
        IReadOnlyList<CompendiumEntry> removed,
        EntryReplacements replacements,
        Func<string, bool> isUsedByObject,
        SourceAccess access,
        string locale,
        CancellationToken cancellationToken)
    {
        var open = removed.SelectMany(entry => WithFormerIds(entry, replacements))
            .Where(alias => !IsReplaced(alias.Id, replacements))
            .ToLookup(alias => alias.Id, alias => alias.EntryId, StringComparer.Ordinal);
        if (open.Count == 0)
        {
            return [];
        }

        var wanted = open.Select(alias => alias.Key).ToHashSet(StringComparer.Ordinal);
        var found = new List<(string EntryId, ReferencingContentResponse Content)>();
        var linksOfRemoved = new Dictionary<string, (string EntryId, ReferencingContentResponse Content)[]>(StringComparer.Ordinal);

        foreach (var entry in await compendium.ListBySystemAsync(systemId, cancellationToken))
        {
            var ids = entry.Layers.Where(layer => entry.IsRemoved || !layer.IsRemoved)
                .SelectMany(layer => EntryContentReferences.Of(layer, wanted));
            var links = LinksTo(ids, () => new ReferencingContentResponse(
                ReferencingContentKind.Entry, entry.Id.Value, entry.Read(access).NameIn(locale)));
            if (entry.IsRemoved)
            {
                linksOfRemoved[entry.Id.Value] = [.. links.Where(link => link.EntryId != entry.Id.Value)];
            }
            else
            {
                found.AddRange(links);
            }
        }

        await foreach (var section in books.ReadLiveAsync(systemId, cancellationToken))
        {
            found.AddRange(LinksTo(EntryContentReferences.Of(section, wanted), () => new ReferencingContentResponse(
                ReferencingContentKind.BookSection,
                section.Id.Value,
                section.Title.Resolve(locale, section.OriginalLanguage).Text)));
        }

        foreach (var plugin in await plugins.ListBySystemAsync(systemId, cancellationToken))
        {
            var pack = PluginPackEntrySource.Of(plugin);
            var ofPlugin = await lookup.LoadReplacementsAsync(systemId, plugin, cancellationToken);
            var missing = wanted.Where(id => pack.Find(id) is null && !IsReplaced(id, ofPlugin)).ToHashSet(StringComparer.Ordinal);
            found.AddRange(LinksTo(EntryContentReferences.Of(pack, missing), () => new ReferencingContentResponse(
                ReferencingContentKind.RulePlugin,
                plugin.Id.Value,
                $"{plugin.Manifest.NameIn(locale)} {plugin.Manifest.Version}")));
        }

        // Removed entries that only link to each other are used by nobody.
        var used = new Queue<string>(removed.Select(entry => entry.Id.Value).Where(isUsedByObject)
            .Concat(found.Select(link => link.EntryId)));
        while (used.TryDequeue(out var id))
        {
            if (linksOfRemoved.Remove(id, out var links))
            {
                found.AddRange(links);
                foreach (var link in links)
                {
                    used.Enqueue(link.EntryId);
                }
            }
        }

        return found;

        (string EntryId, ReferencingContentResponse Content)[] LinksTo(
            IEnumerable<string> ids, Func<ReferencingContentResponse> describe)
        {
            string[] targets = [.. ids.SelectMany(id => open[id]).Distinct(StringComparer.Ordinal)];
            if (targets.Length == 0)
            {
                return [];
            }

            var content = describe();
            return [.. targets.Select(target => (target, content))];
        }
    }

    private async Task<Dictionary<string, ReferencedEntryResponse>> NameChoicesAsync(
        IEnumerable<EntryReplacements> replacements, SourceAccess access, string locale, CancellationToken cancellationToken)
    {
        EntryReplacement[] chosen = [.. replacements.SelectMany(system => system.Chosen)];
        var targets = await lookup.FindStoredAsync([.. chosen.Select(choice => choice.To)], cancellationToken);
        return chosen.ToDictionary(
            choice => choice.From.Value,
            choice => new ReferencedEntryResponse(
                choice.To.Value,
                targets.TryGetValue(choice.To, out var target) ? target.Read(access).NameIn(locale) : choice.To.Value),
            StringComparer.Ordinal);
    }

    private async Task<HashSet<string>> FindPacksWithActiveEntriesAsync(
        RemovedContent removed, CancellationToken cancellationToken)
    {
        var active = new HashSet<string>(StringComparer.Ordinal);
        foreach (var id in removed.Packs.Select(pack => ContentPackId.From(pack.PackId!)))
        {
            if ((await compendium.ListByPackAsync(id, cancellationToken)).Any(entry => !entry.LayerOf(id)!.IsRemoved))
            {
                active.Add(id.Value);
            }
        }

        return active;
    }

    private static IEnumerable<(string Id, string EntryId)> WithFormerIds(CompendiumEntry entry, EntryReplacements replacements) =>
        replacements.ReplacedBy(entry.Id).Append(entry.Id.Value).Select(id => (id, entry.Id.Value));

    private static bool IsReplaced(string id, EntryReplacements replacements) =>
        replacements.Effective.Any(replacement => replacement.From.Value == id);
}
