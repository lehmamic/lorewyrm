using DmTool.Application.Abstractions.Images;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.RuleSystems;
using DmTool.Domain.Compendium;
using NodaTime;

namespace DmTool.Application.Compendium.Commands.ImportContentPack;

public sealed class ContentPackImporter(
    ICompendiumRepository compendium,
    IBookContentRepository books,
    IContentPackRepository packs,
    IImageStore images,
    RuleSystemDirectory ruleSystems,
    IClock clock)
{
    internal async Task<ContentPackImport> PrepareAsync(
        ImportContentPackCommand command, PluginPackRules? rules, CancellationToken cancellationToken)
    {
        var now = clock.GetCurrentInstant();
        var parsed = ContentPackReader.Read(command, rules, await ruleSystems.LoadAsync(cancellationToken), now);
        var installed = await packs.FindByIdAsync(parsed.Pack.Id, cancellationToken);
        if (installed is not null)
        {
            parsed = parsed with { Pack = parsed.Pack.WithFirstImportedAt(installed.FirstImportedAt) };
        }

        var pack = parsed.Pack;
        if (installed?.ContentHash == pack.ContentHash && installed.Origin == pack.Origin)
        {
            return new ContentPackImport(
                parsed, installed, [], [], [], [], null,
                new ImportContentPackResponse(pack.Id.Value, pack.Version, ImportStatus.Unchanged, 0, 0, parsed.Entries.Count, 0));
        }

        var sectionIds = parsed.Sections.Select(section => section.Id).ToHashSet();
        var storedSections = await books.ListVersionsAsync(pack.Id, sectionIds, cancellationToken);
        await EnsureNoForeignContentAsync(parsed, storedSections, cancellationToken);

        var existing = (await compendium.ListByPackAsync(pack.Id, cancellationToken)).ToDictionary(entry => entry.Id);
        var layers = parsed.Entries.ToDictionary(
            entry => entry.Id, entry => entry.LayerOf(pack.Id)! with { FirstImportedAt = pack.FirstImportedAt });
        var added = layers.Where(entry => !existing.ContainsKey(entry.Key))
            .Select(entry => new CompendiumEntry(entry.Key, [entry.Value]))
            .ToArray();
        var changed = existing.Values
            .Where(entry => layers.TryGetValue(entry.Id, out var layer) && Differs(entry.LayerOf(pack.Id)!, layer))
            .Select(entry => entry.WithLayer(layers[entry.Id]))
            .ToArray();
        var removed = existing.Values
            .Where(entry => !layers.ContainsKey(entry.Id) && entry.LayerOf(pack.Id) is { IsRemoved: false })
            .Select(entry => entry.WithLayer(entry.LayerOf(pack.Id)! with { RemovedAt = now }))
            .ToArray();

        var sectionHashes = storedSections.ToDictionary(section => section.Id, section => section.ContentHash);
        var changedSections = parsed.Sections
            .Where(section => sectionHashes.GetValueOrDefault(section.Id) != section.ContentHash)
            .ToArray();
        var removedSections = sectionHashes.Keys.Where(id => !sectionIds.Contains(id)).ToArray();

        return new ContentPackImport(
            parsed,
            installed,
            [.. added, .. changed],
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
                removed.Length,
                changedSections.Length,
                removedSections.Length));
    }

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
        await compendium.SaveAsync([.. import.Written, .. import.Removed], cancellationToken);
        await books.SaveAsync(import.WrittenSections, cancellationToken);
        await books.DeleteAsync(import.RemovedSections, cancellationToken);
        await packs.SaveAsync(import.Parsed.Pack.WithImportedAt(clock.GetCurrentInstant()), cancellationToken);
    }

    internal static string? ConflictWith(ContentPack? installed, ParsedContentPack parsed) =>
        installed is { ContentHash.Length: > 0 }
        && installed.Version == parsed.Pack.Version
        && !parsed.Pack.IsDevelopment
        && !parsed.HashesOfEveryDerivation.Contains(installed.ContentHash)
            ? $"The content pack {installed.Id} {installed.Version} is already installed with other content. Publish a new version instead."
            : null;

    private static bool Differs(EntryLayer old, EntryLayer current) =>
        old.IsRemoved
        || old.ContentHash != current.ContentHash
        || old.Origin != current.Origin
        || !old.Facets.SequenceEqual(current.Facets)
        || old.FirstImportedAt != current.FirstImportedAt;

    private async Task EnsureNoForeignContentAsync(
        ParsedContentPack parsed, IReadOnlyList<BookSectionVersion> sections, CancellationToken cancellationToken)
    {
        var foreign = (await compendium.FindByIdsAsync([.. parsed.Entries.Select(entry => entry.Id)], cancellationToken))
            .Select(entry => (entry.Id, Layer: entry.Layers.FirstOrDefault(layer => layer.PackId != parsed.Pack.Id)))
            .Where(entry => entry.Layer is not null)
            .Select(entry => $"{entry.Id}: the id belongs to the content pack {entry.Layer!.PackId}")
            .Concat(sections
                .Where(section => section.PackId != parsed.Pack.Id)
                .Select(section => $"{section.Id}: the section belongs to the content pack {section.PackId}"))
            .ToArray();

        if (foreign.Length > 0)
        {
            throw new ContentPackRejectedException(foreign);
        }
    }

    private async Task SaveImagesAsync(ContentPackImport import, CancellationToken cancellationToken)
    {
        var needed = import.Written.Select(entry => entry.LayerOf(import.Parsed.Pack.Id)?.Image?.ImageId).OfType<Domain.Images.ImageId>()
            .Concat(import.WrittenSections.SelectMany(section => section.Images).Select(image => image.ImageId))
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
