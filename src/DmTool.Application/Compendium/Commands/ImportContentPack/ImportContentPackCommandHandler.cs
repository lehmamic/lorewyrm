using DmTool.Application.Abstractions.Images;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Compendium;
using Mediator;
using NodaTime;

namespace DmTool.Application.Compendium.Commands.ImportContentPack;

[AllowWithoutResourceAuthorization("Sent by the server at start and by the upload, which checks the administrator before.")]
public sealed class ImportContentPackCommandHandler(
    ICompendiumRepository compendium,
    IContentPackRepository packs,
    IImageStore images,
    IClock clock)
    : ICommandHandler<ImportContentPackCommand, ImportContentPackResponse>
{
    public async ValueTask<ImportContentPackResponse> Handle(
        ImportContentPackCommand command, CancellationToken cancellationToken)
    {
        var now = clock.GetCurrentInstant();
        var parsed = ContentPackReader.Read(command, now);
        var pack = parsed.Pack;

        var installed = await packs.FindByIdAsync(pack.Id, cancellationToken);
        if (installed?.ContentHash == pack.ContentHash)
        {
            return new ImportContentPackResponse(pack.Id.Value, pack.Version, ImportStatus.Unchanged, 0, 0, parsed.Entries.Count, 0);
        }

        await EnsureNoForeignEntriesAsync(parsed, cancellationToken);

        var existing = (await compendium.ListByPackAsync(pack.Id, cancellationToken)).ToDictionary(entry => entry.Id);
        var added = parsed.Entries.Where(entry => !existing.ContainsKey(entry.Id)).ToArray();
        var changed = parsed.Entries
            .Where(entry => existing.TryGetValue(entry.Id, out var old) && (old.ContentHash != entry.ContentHash || old.IsRemoved))
            .ToArray();
        var current = parsed.Entries.Select(entry => entry.Id).ToHashSet();
        var removed = existing.Values.Where(entry => !entry.IsRemoved && !current.Contains(entry.Id)).ToArray();

        foreach (var entry in removed)
        {
            entry.MarkRemoved(now);
        }

        if (installed is not null)
        {
            await packs.SaveAsync(installed.WithoutContentHash(), cancellationToken);
        }

        await SaveImagesAsync(parsed, [.. added, .. changed], cancellationToken);
        await compendium.SaveAsync([.. added, .. changed, .. removed], cancellationToken);
        await packs.SaveAsync(pack, cancellationToken);

        return new ImportContentPackResponse(
            pack.Id.Value,
            pack.Version,
            existing.Count == 0 ? ImportStatus.Imported : ImportStatus.Updated,
            added.Length,
            changed.Length,
            parsed.Entries.Count - added.Length - changed.Length,
            removed.Length);
    }

    private async Task EnsureNoForeignEntriesAsync(ParsedContentPack parsed, CancellationToken cancellationToken)
    {
        var foreign = (await compendium.FindByIdsAsync([.. parsed.Entries.Select(entry => entry.Id)], cancellationToken))
            .Where(entry => entry.PackId != parsed.Pack.Id)
            .Select(entry => $"{entry.Id}: the id belongs to the content pack {entry.PackId}")
            .ToArray();

        if (foreign.Length > 0)
        {
            throw new ContentPackRejectedException(foreign);
        }
    }

    private async Task SaveImagesAsync(
        ParsedContentPack parsed, IEnumerable<CompendiumEntry> entries, CancellationToken cancellationToken)
    {
        var needed = entries.Select(entry => entry.Image?.ImageId).OfType<Domain.Images.ImageId>().Distinct();

        foreach (var id in needed)
        {
            if (!await images.ExistsAsync(id, cancellationToken))
            {
                await images.SaveAsync(parsed.Images[id], cancellationToken);
            }
        }
    }
}
