using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Compendium;
using DmTool.Domain.Compendium;
using DmTool.Domain.Migrations;
using Microsoft.Extensions.Logging;
using NodaTime;

namespace DmTool.Application.Cleanup;

public sealed partial class RemovedContentCleanup(
    ICompendiumEntryStore entries,
    IRetiredBookSectionStore sections,
    IContentPackRepository packs,
    IEntryReplacementRepository replacements,
    IMigrationRunRepository runs,
    ICleanupJournal journal,
    EntryReplacementCatalog catalog,
    ILogger<RemovedContentCleanup> logger)
{
    internal async Task DeleteAsync(
        StartedCleanup cleanup,
        IReadOnlyList<RemovedSubject> subjects,
        UsedContent content,
        CancellationToken cancellationToken)
    {
        if (subjects.Count == 0)
        {
            return;
        }

        ContentPackId[] deletedPacks = [.. subjects.Where(subject => subject.EntryId is null).Select(PackIdOf)];
        var deletedLayers = subjects
            .SelectMany(subject => subject.EntryNames.Keys, (subject, id) => (Entry: content.FindEntry(id)!, Subject: subject))
            .GroupBy(item => item.Entry.Id)
            .Select(group => LayersOf(
                group.First().Entry,
                group.SelectMany(item => item.Subject.PackIds).Select(ContentPackId.From).ToHashSet()))
            .ToArray();

        var installed = (await packs.ListAsync(cancellationToken)).ToDictionary(pack => pack.Id);
        ContentPack[] incomplete =
        [
            .. deletedLayers.SelectMany(deleted => deleted.Layers)
                .Where(layer => layer is { RemovedAt: null, RetiredAt: not null })
                .Select(layer => layer.PackId)
                .Except(deletedPacks)
                .Select(id => installed.GetValueOrDefault(id))
                .OfType<ContentPack>()
                .Where(pack => pack.IsRetired),
        ];

        foreach (var (entry, layers) in deletedLayers)
        {
            await journal.AddAsync(cleanup, new CleanedUpEntry(entry.Id, layers), cancellationToken);
        }

        var deletedSections = new Dictionary<ContentPackId, BookSectionId[]>();
        foreach (var packId in deletedPacks)
        {
            var retired = await sections.ListRetiredAsync(packId, cancellationToken);
            deletedSections[packId] = [.. retired.Select(item => item.Section.Id)];
            foreach (var section in retired)
            {
                await journal.AddAsync(cleanup, new CleanedUpSection(section), cancellationToken);
            }

            await journal.AddAsync(cleanup, new CleanedUpPack(installed[packId], IsDeleted: true), cancellationToken);
        }

        foreach (var pack in incomplete)
        {
            await journal.AddAsync(cleanup, new CleanedUpPack(pack, IsDeleted: false), cancellationToken);
        }

        await replacements.KeepClaimsAsync(
            [
                .. deletedLayers
                    .SelectMany(deleted => new CompendiumEntry(deleted.Entry.Id, deleted.Layers).ReplacementClaims)
                    .Distinct(),
            ],
            cancellationToken);

        await KeepChoicesAsync([.. deletedLayers.Where(IsWhole).Select(deleted => deleted.Entry.Id)], cleanup.StartedAt, cancellationToken);

        // Before the entries, so that a pack that lacks some of them can never be restored
        foreach (var pack in incomplete)
        {
            await packs.SaveAsync(pack.CleanUp(cleanup.StartedAt), cancellationToken);
        }

        foreach (var (entry, layers) in deletedLayers)
        {
            if (entry.WithoutLayers(layers.Select(layer => layer.PackId).ToHashSet()) is { } remaining)
            {
                await entries.SaveAsync([remaining], cancellationToken);
            }
            else
            {
                await entries.DeleteAsync(entry.Id, cancellationToken);
            }

            Log(cleanup, entry, layers);
        }

        foreach (var packId in deletedPacks)
        {
            await sections.DeleteAsync(packId, deletedSections[packId], cancellationToken);
            await packs.DeleteAsync(packId, cancellationToken);
            LogPack(packId.Value, cleanup.AdministratorId, cleanup.Id.Value);
        }

        catalog.Invalidate();
    }

    // A run chosen for a layer stored no choice, and taking it back would bring back an id that leads nowhere.
    private async Task KeepChoicesAsync(
        HashSet<CompendiumEntryId> deleted, Instant now, CancellationToken cancellationToken)
    {
        foreach (var systemId in deleted.Select(id => id.SystemId).Distinct())
        {
            var known = await catalog.LoadAsync(systemId, plugin: null, cancellationToken);
            var replaced = known.Chosen.Concat(known.Effective)
                .Select(choice => choice.From)
                .ToHashSet();
            var ofRuns = (await runs.ListReplacementRunsAsync(systemId, cancellationToken))
                .Where(run => run.IsChosenReplacement
                              && (run.IsMigrating || run.Status == MigrationRunStatus.Reverting || run.CanBeTakenBack(now)))
                .OrderBy(run => run.CreatedAt)
                .SelectMany(run => run.Replacements)
                .Where(choice => deleted.Contains(choice.From) && !replaced.Contains(choice.From));
            foreach (var choice in ofRuns)
            {
                await replacements.ChooseAsync(choice, cancellationToken);
            }
        }
    }

    private static bool IsWhole((CompendiumEntry Entry, IReadOnlyList<EntryLayer> Layers) deleted) =>
        deleted.Layers.Count == deleted.Entry.Layers.Count;

    private static (CompendiumEntry Entry, IReadOnlyList<EntryLayer> Layers) LayersOf(
        CompendiumEntry entry, HashSet<ContentPackId> packIds) =>
        (entry, [.. entry.Layers.Where(layer => layer.IsRemoved && packIds.Contains(layer.PackId))]);

    private static ContentPackId PackIdOf(RemovedSubject subject) => ContentPackId.From(subject.PackId!);

    private void Log(StartedCleanup cleanup, CompendiumEntry entry, IReadOnlyList<EntryLayer> layers)
    {
        if (layers.Count == entry.Layers.Count)
        {
            LogEntry(entry.Id.Value, cleanup.AdministratorId, cleanup.Id.Value);
            return;
        }

        foreach (var layer in layers)
        {
            LogLayer(entry.Id.Value, layer.PackId.Value, cleanup.AdministratorId, cleanup.Id.Value);
        }
    }

    [LoggerMessage(
        Level = LogLevel.Information,
        Message = "The compendium entry {EntryId} was deleted by {AdministratorId} in the cleanup {CleanupId}.")]
    private partial void LogEntry(string entryId, Guid administratorId, Guid cleanupId);

    [LoggerMessage(
        Level = LogLevel.Information,
        Message = "The version of {EntryId} from the content pack {PackId} was deleted by {AdministratorId} in the cleanup {CleanupId}.")]
    private partial void LogLayer(string entryId, string packId, Guid administratorId, Guid cleanupId);

    [LoggerMessage(
        Level = LogLevel.Information,
        Message = "The content pack {PackId} was deleted by {AdministratorId} in the cleanup {CleanupId}.")]
    private partial void LogPack(string packId, Guid administratorId, Guid cleanupId);
}
