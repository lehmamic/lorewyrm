using DmTool.Application.Abstractions.Images;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Books;
using DmTool.Application.Mail;
using DmTool.Application.RulePlugins;
using DmTool.Application.RuleSystems;
using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;
using NodaTime;

namespace DmTool.Application.Compendium.Commands.ImportContentPack;

public sealed class ContentPackImporter(
    ICompendiumRepository compendium,
    IBookContentRepository books,
    IContentPackRepository packs,
    IImageStore images,
    RuleSystemDirectory ruleSystems,
    RulePluginSelection plugins,
    PublicAddress address,
    IClock clock)
{
    private static readonly IReadOnlyDictionary<CompendiumEntryId, EntryLayer> NoLayers =
        new Dictionary<CompendiumEntryId, EntryLayer>();

    internal async Task<ContentPackImport> PrepareAsync(
        ImportContentPackCommand command,
        PluginPackRules? rules,
        CancellationToken cancellationToken,
        bool replacesCleanedUpPack = false)
    {
        var now = clock.GetCurrentInstant();
        var parsed = ContentPackReader.Read(command, rules, await ruleSystems.LoadAsync(cancellationToken), now);
        var installed = await packs.FindByIdAsync(parsed.Pack.Id, cancellationToken);
        if (installed is not null)
        {
            parsed = parsed with { Pack = parsed.Pack.Continuing(installed) };
        }

        var pack = parsed.Pack;
        if (installed is { IsRetired: true } && !(replacesCleanedUpPack && !installed.Retirement!.CanBeRestored))
        {
            return new ContentPackImport(
                parsed, installed, NoLayers, NoLayers, [], [], null,
                new ImportContentPackResponse(pack.Id.Value, pack.Version, ImportStatus.Unchanged, 0, 0, 0, 0)
                {
                    Warnings =
                    [
                        $"The content pack {pack.Id} is retired, so nothing was imported. "
                        + (installed.Retirement!.CanBeRestored
                            ? "Restore it under Administration > Extensions and upload it again."
                            : "Upload it to bring it back."),
                    ],
                });
        }

        if (installed is { IsRetired: false } && installed.ContentHash == pack.ContentHash && installed.Origin == pack.Origin)
        {
            return new ContentPackImport(
                parsed, installed, NoLayers, NoLayers, [], [], null,
                new ImportContentPackResponse(pack.Id.Value, pack.Version, ImportStatus.Unchanged, 0, 0, parsed.Entries.Count, 0));
        }

        var sectionIds = parsed.Sections.Select(section => section.Id).ToHashSet();
        var storedSections = await books.ListVersionsAsync(pack.Id, cancellationToken);

        var existing = (await compendium.ListVersionsAsync(pack.Id, cancellationToken)).ToDictionary(entry => entry.Id);
        var layers = parsed.Entries.ToDictionary(entry => entry.Id, parsed.LayerOf);
        var added = layers.Where(entry => !existing.ContainsKey(entry.Key))
            .ToArray();
        var extended = await compendium.FindVersionsAsync([.. added.Select(entry => entry.Key)], cancellationToken);
        var changed = existing.Values
            .Where(entry => layers.TryGetValue(entry.Id, out var layer) && Differs(entry.LayerOf(pack.Id)!, layer))
            .Select(entry => KeyValuePair.Create(entry.Id, layers[entry.Id]))
            .ToArray();
        CompendiumEntryId[] missing =
        [
            .. existing.Values
                .Where(entry => !layers.ContainsKey(entry.Id) && entry.LayerOf(pack.Id) is { RemovedAt: null })
                .Select(entry => entry.Id),
        ];
        var removed = (await compendium.FindByIdsAsync(missing, cancellationToken))
            .ToDictionary(entry => entry.Id, entry => entry.LayerOf(pack.Id)! with { RemovedAt = now, RetiredAt = null });

        var sectionHashes = storedSections.Where(section => !section.IsRetired)
            .ToDictionary(section => section.Id, section => section.ContentHash);
        var changedSections = parsed.Sections
            .Where(section => sectionHashes.GetValueOrDefault(section.Id) != section.ContentHash)
            .ToArray();
        var removedSections = storedSections.Select(section => section.Id).Where(id => !sectionIds.Contains(id)).ToArray();

        return new ContentPackImport(
            parsed,
            installed,
            added.Concat(changed).ToDictionary(),
            removed,
            changedSections,
            removedSections,
            ConflictWith(installed, parsed),
            new ImportContentPackResponse(
                pack.Id.Value,
                pack.Version,
                existing.Count == 0 && storedSections.Count == 0 ? ImportStatus.Imported : ImportStatus.Updated,
                added.Length,
                changed.Length,
                parsed.Entries.Count - added.Length - changed.Length,
                removed.Count,
                changedSections.Length,
                removedSections.Length)
            {
                ExtendedIds = [.. extended.Select(entry => entry.Id.Value).Order(StringComparer.Ordinal)],
                RuleConflicts = await FindRuleConflictsAsync(
                    pack, [.. existing.Values, .. extended], layers, cancellationToken),
            });
    }

    internal async Task<PackFindings> CheckAcrossPacksAsync(
        RuleSystemId systemId,
        IReadOnlyCollection<PackEntry> incoming,
        IReadOnlySet<ContentPackId> replacedPacks,
        bool includeInstalledPlugin,
        CancellationToken cancellationToken)
    {
        var plugin = includeInstalledPlugin
            ? (await plugins.ResolveLatestForSystemAsync(systemId, cancellationToken)).Plugin
            : null;
        PackEntry[] pluginEntries = plugin is null
            ? []
            : [.. PackEntry.Of(PluginPackEntrySource.Of(plugin), plugin.Manifest)];
        var stored = await compendium.ListReplacementsAsync(systemId, [], cancellationToken);

        if (stored.Claims.Count == 0
            && incoming.All(entry => entry.RollTable is null)
            && incoming.Concat(pluginEntries).All(entry => entry.Replaces.Count == 0))
        {
            return PackFindings.None;
        }

        PackEntry[] installed = [.. pluginEntries, .. await ListActiveAsync(systemId, replacedPacks, cancellationToken)];
        return ReplacementRules.Check(incoming, installed).And(RollTableRules.Check(incoming, installed));
    }

    internal async Task<PackOverviewResponse> OverviewOfAsync(ContentPackImport import, CancellationToken cancellationToken)
    {
        var pack = import.Parsed.Pack;
        var (plugin, _) = await plugins.ResolveLatestForSystemAsync(pack.SystemId, cancellationToken);
        var comparison = await CompareAsync(
            pack.SystemId, plugin?.Pack ?? RulePluginBundle.EmptyPack, stored: [], [import], cancellationToken);
        return comparison.OverviewOf(pack);
    }

    internal async Task<IReadOnlyList<PackOverviewResponse>> OverviewsOfInstalledAsync(
        RuleSystemId systemId,
        string pluginPack,
        IReadOnlyList<ContentPackImport> imports,
        CancellationToken cancellationToken)
    {
        var brought = imports.Select(import => import.Parsed.Pack.Id).ToHashSet();
        ContentPack[] installed =
        [
            .. (await packs.ListAsync(cancellationToken))
                .Where(pack => pack.SystemId == systemId
                    && pack is { Origin: PackOrigin.ContentPack, IsRetired: false }
                    && !brought.Contains(pack.Id))
                .OrderBy(pack => pack.Id.Value, StringComparer.Ordinal),
        ];
        if (installed.Length == 0)
        {
            return [];
        }

        var comparison = await CompareAsync(
            systemId, pluginPack, [.. installed.Select(pack => pack.Id)], imports, cancellationToken);
        return [.. installed.Select(comparison.OverviewOf)];
    }

    private async Task<PackComparison> CompareAsync(
        RuleSystemId systemId,
        string pluginPack,
        IReadOnlyCollection<ContentPackId> stored,
        IReadOnlyList<ContentPackImport> imports,
        CancellationToken cancellationToken)
    {
        ParsedContentPack[] uploaded = [.. imports.Where(import => !import.IsOfRetiredPack).Select(import => import.Parsed)];
        var entries = (await compendium.ListOutlinesAsync(
                systemId, stored, [.. uploaded.Select(parsed => parsed.Pack.Id)], cancellationToken))
            .ToDictionary(entry => entry.Id);
        foreach (var parsed in uploaded)
        {
            foreach (var entry in parsed.Entries)
            {
                var layer = parsed.LayerOf(entry);
                entries[entry.Id] = entries.GetValueOrDefault(entry.Id)?.WithLayer(layer)
                    ?? new EntryOutline(new CompendiumEntry(entry.Id, [layer]));
            }
        }

        return new PackComparison(entries.Values, pluginPack);
    }

    private async Task<IEnumerable<PackEntry>> ListActiveAsync(
        RuleSystemId systemId, IReadOnlySet<ContentPackId> replacedPacks, CancellationToken cancellationToken) =>
        (await compendium.ListInstalledAsync(systemId, replacedPacks, cancellationToken))
            .Select(entry => new PackEntry(entry.Id, $"the content pack {entry.PackId}", entry.Replaces, entry.RollTable));

    private async Task<IReadOnlyList<RuleConflictResponse>> FindRuleConflictsAsync(
        ContentPack pack,
        IReadOnlyCollection<EntryVersion> stored,
        IReadOnlyDictionary<CompendiumEntryId, EntryLayer> layers,
        CancellationToken cancellationToken)
    {
        CompendiumEntryId[] inOtherBooks =
        [
            .. stored
                .Where(entry => layers.TryGetValue(entry.Id, out var layer) && IsInOtherBook(entry, LayerVersion.Of(layer)))
                .Select(entry => entry.Id),
        ];
        if (inOtherBooks.Length == 0)
        {
            return [];
        }

        ContentPack[] installed = [.. (await packs.ListAsync(cancellationToken)).Where(other => other.Id != pack.Id && !other.IsRetired), pack];
        var access = new SourceAccess(BookRanking.ByDate(BookCatalog.BooksOf(installed).Select(book => book.Dated)));

        return
        [
            .. (await compendium.FindOutlinesAsync(inOtherBooks, cancellationToken))
                .OrderBy(entry => entry.Id.Value, StringComparer.Ordinal)
                .SelectMany(
                    entry => entry.WithLayer(layers[entry.Id]).FindContradictionsOf(pack.Id, access),
                    (entry, found) => new RuleConflictResponse(
                        entry.Id.Value,
                        found.Shown.Name.Resolve(LocalizedText.Fallback, found.Shown.Layer.OriginalLanguage).Text,
                        found.Shown.Source,
                        LinkTo(entry.Id, found.Shown),
                        found.Replaced.Source,
                        LinkTo(entry.Id, found.Replaced))),
        ];
    }

    private static bool IsInOtherBook(EntryVersion entry, LayerVersion own) =>
        entry.Layers.Any(layer => layer.PackId != own.PackId && !layer.IsRemoved && layer.Books.Except(own.Books).Any());

    private string LinkTo(CompendiumEntryId id, EntryView view) =>
        address.LinkTo($"/compendium/entries/{Uri.EscapeDataString(id.Value)}?version={Uri.EscapeDataString(view.Source)}");

    internal async Task ApplyAsync(ContentPackImport import, CancellationToken cancellationToken)
    {
        if (import.Response.Status == ImportStatus.Unchanged)
        {
            return;
        }

        if (import.Installed is not null)
        {
            await packs.SaveAsync(import.Installed.WithoutContentHash(), cancellationToken);
        }

        await SaveImagesAsync(import, cancellationToken);
        await SaveLayersAsync(import, cancellationToken);
        await books.SaveAsync(import.WrittenSections, cancellationToken);
        await books.DeleteAsync(import.Parsed.Pack.Id, import.RemovedSections, cancellationToken);
        await packs.SaveAsync(import.Parsed.Pack.WithImportedAt(clock.GetCurrentInstant()), cancellationToken);
    }

    internal static string? ConflictWith(ContentPack? installed, ParsedContentPack parsed) =>
        installed is { ContentHash.Length: > 0 }
        && installed.Version == parsed.Pack.Version
        && !parsed.Pack.IsDevelopment
        && !parsed.HashesOfEveryDerivation.Contains(installed.ContentHash)
            ? $"The content pack {installed.Id} {installed.Version} is already installed with other content. Publish a new version instead."
            : null;

    private static bool Differs(LayerVersion old, EntryLayer current) =>
        old.IsRemoved
        || old.ContentHash != current.ContentHash
        || old.Origin != current.Origin
        || !old.Facets.SequenceEqual(current.Facets)
        || old.FirstImportedAt != current.FirstImportedAt;

    private async Task SaveLayersAsync(ContentPackImport import, CancellationToken cancellationToken)
    {
        CompendiumEntryId[] ids = [.. import.Written.Keys, .. import.Removed.Keys];
        var stored = (await compendium.FindByIdsAsync(ids, cancellationToken)).ToDictionary(entry => entry.Id);
        await compendium.SaveAsync(
            [.. ids.Select(id => import.LayerOnto(id, stored.GetValueOrDefault(id))!)], cancellationToken);
    }

    private async Task SaveImagesAsync(ContentPackImport import, CancellationToken cancellationToken)
    {
        var needed = import.Written.Values.Select(layer => layer.Image?.ImageId).OfType<Domain.Images.ImageId>()
            .Concat(import.WrittenSections.SelectMany(section => section.Images).Select(image => image.ImageId))
            .Concat(import.Parsed.Pack.Sources.Select(source => source.Cover).OfType<Domain.Images.ImageId>())
            .Distinct();

        foreach (var id in needed)
        {
            if (!await images.ExistsAsync(id, cancellationToken))
            {
                await images.SaveAsync(import.Parsed.Images[id], cancellationToken);
            }
        }
    }
}
