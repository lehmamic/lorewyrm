using System.Runtime.CompilerServices;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Migrations;
using DmTool.Domain.RuleSystems;
using MongoDB.Driver;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Migrations;

internal sealed class MongoMigrationRunRepository(IMongoDatabase database, IClock clock) : IMigrationRunRepository
{
    private static readonly MigrationRunStatus[] Unfinished =
        [MigrationRunStatus.Pending, MigrationRunStatus.Running, MigrationRunStatus.Reverting];

    private readonly IMongoCollection<MigrationRunDocument> _runs =
        database.GetCollection<MigrationRunDocument>(MigrationRunDocument.CollectionName);

    private readonly IMongoCollection<ReplacementRunDocument> _replacementRuns =
        database.GetCollection<ReplacementRunDocument>(ReplacementRunDocument.CollectionName);

    private readonly IMongoCollection<MigrationItemDocument> _items =
        database.GetCollection<MigrationItemDocument>(MigrationItemDocument.CollectionName);

    public async Task<bool> AddIfMissingAsync(MigrationRun run, CancellationToken cancellationToken)
    {
        try
        {
            await (run.ReplacesEntries
                ? _replacementRuns.InsertOneAsync(
                    ReplacementRunDocument.From(run) with { Version = 1 }, cancellationToken: cancellationToken)
                : _runs.InsertOneAsync(
                    MigrationRunDocument.From(run) with { Version = 1 }, cancellationToken: cancellationToken));
        }
        catch (MongoWriteException exception) when (exception.WriteError.Category == ServerErrorCategory.DuplicateKey)
        {
            return false;
        }

        run.MarkSaved(1);
        return true;
    }

    public async Task<MigrationRun?> FindByIdAsync(MigrationRunId id, CancellationToken cancellationToken) =>
        (await _runs.Find(run => run.Id == id).FirstOrDefaultAsync(cancellationToken))?.ToRun()
        ?? (await _replacementRuns.Find(run => run.Id == id).FirstOrDefaultAsync(cancellationToken))?.ToRun();

    public async Task<MigrationRun?> FindByKeyAsync(string key, CancellationToken cancellationToken) =>
        (await _runs.Find(run => run.Key == key).FirstOrDefaultAsync(cancellationToken))?.ToRun()
        ?? (await _replacementRuns.Find(run => run.Key == key).FirstOrDefaultAsync(cancellationToken))?.ToRun();

    public async Task<IReadOnlyList<MigrationRun>> ListNewestAsync(int limit, CancellationToken cancellationToken)
    {
        var documents = await _runs.Find(_ => true)
            .SortByDescending(run => run.CreatedAt)
            .Limit(limit)
            .ToListAsync(cancellationToken);
        var replacements = await _replacementRuns.Find(_ => true)
            .SortByDescending(run => run.CreatedAt)
            .Limit(limit)
            .ToListAsync(cancellationToken);

        return
        [
            .. documents.Select(document => document.ToRun())
                .Concat(replacements.Select(document => document.ToRun()))
                .OrderByDescending(run => run.CreatedAt)
                .Take(limit),
        ];
    }

    public async Task<IReadOnlyList<MigrationRun>> ListReplacementRunsAsync(
        RuleSystemId systemId, CancellationToken cancellationToken)
    {
        var documents = await _replacementRuns.Find(run => run.SystemId == systemId.Value).ToListAsync(cancellationToken);

        return [.. documents.Select(document => document.ToRun())];
    }

    public async Task UpdateAsync(MigrationRun run, CancellationToken cancellationToken)
    {
        var loaded = run.Version;
        var next = (loaded ?? 0) + 1;
        var result = run.ReplacesEntries
            ? await _replacementRuns.ReplaceOneAsync(
                document => document.Id == run.Id && document.Version == loaded,
                ReplacementRunDocument.From(run) with { Version = next },
                cancellationToken: cancellationToken)
            : await _runs.ReplaceOneAsync(
                document => document.Id == run.Id && document.Version == loaded,
                MigrationRunDocument.From(run) with { Version = next },
                cancellationToken: cancellationToken);

        ConcurrentChange.ThrowIfNotMatched(result);
        run.MarkSaved(next);
    }

    public async Task<MigrationRun?> ClaimDueAsync(Duration lease, CancellationToken cancellationToken)
    {
        while (true)
        {
            var now = clock.GetCurrentInstant();
            var version = await _runs
                .Find(run => Unfinished.Contains(run.Status) && (run.LeasedUntil == null || run.LeasedUntil <= now))
                .SortBy(run => run.CreatedAt)
                .FirstOrDefaultAsync(cancellationToken);
            var replacement = await _replacementRuns
                .Find(run => Unfinished.Contains(run.Status) && (run.LeasedUntil == null || run.LeasedUntil <= now))
                .SortBy(run => run.CreatedAt)
                .FirstOrDefaultAsync(cancellationToken);

            if (replacement is not null && (version is null || replacement.CreatedAt <= version.CreatedAt))
            {
                if (await ClaimReplacementAsync(replacement.Id, now, lease, cancellationToken) is { } claimed)
                {
                    return claimed;
                }
            }
            else if (version is null)
            {
                return null;
            }
            else if (await ClaimVersionAsync(version.Id, now, lease, cancellationToken) is { } claimed)
            {
                return claimed;
            }
        }
    }

    private async Task<MigrationRun?> ClaimVersionAsync(
        MigrationRunId id, Instant now, Duration lease, CancellationToken cancellationToken) =>
        (await _runs.FindOneAndUpdateAsync<MigrationRunDocument>(
            run => run.Id == id && Unfinished.Contains(run.Status) && (run.LeasedUntil == null || run.LeasedUntil <= now),
            Builders<MigrationRunDocument>.Update
                .Set(run => run.LeasedUntil, now + lease)
                .Inc(run => run.Version, 1),
            new FindOneAndUpdateOptions<MigrationRunDocument> { ReturnDocument = ReturnDocument.After },
            cancellationToken))?.ToRun();

    private async Task<MigrationRun?> ClaimReplacementAsync(
        MigrationRunId id, Instant now, Duration lease, CancellationToken cancellationToken) =>
        (await _replacementRuns.FindOneAndUpdateAsync<ReplacementRunDocument>(
            run => run.Id == id && Unfinished.Contains(run.Status) && (run.LeasedUntil == null || run.LeasedUntil <= now),
            Builders<ReplacementRunDocument>.Update
                .Set(run => run.LeasedUntil, now + lease)
                .Inc(run => run.Version, 1),
            new FindOneAndUpdateOptions<ReplacementRunDocument> { ReturnDocument = ReturnDocument.After },
            cancellationToken))?.ToRun();

    public Task SaveItemAsync(MigrationItem item, CancellationToken cancellationToken)
    {
        var document = MigrationItemDocument.From(item);

        return _items.ReplaceOneAsync(
            existing => existing.Id == document.Id, document, new ReplaceOptions { IsUpsert = true }, cancellationToken);
    }

    public async Task<MigrationItem?> FindItemAsync(
        MigrationRunId runId, MigrationSubject subject, CancellationToken cancellationToken)
    {
        var id = MigrationItemDocument.IdOf(runId, subject);

        return (await _items.Find(item => item.Id == id).FirstOrDefaultAsync(cancellationToken))?.ToItem();
    }

    public async IAsyncEnumerable<MigrationItem> ReadStateBackupsAsync(
        [EnumeratorCancellation] CancellationToken cancellationToken)
    {
        using var cursor = await _items
            .Find(item => item.Outcome == MigrationOutcome.Migrated && (item.Character != null || item.Statblock != null))
            .ToCursorAsync(cancellationToken);
        while (await cursor.MoveNextAsync(cancellationToken))
        {
            foreach (var document in cursor.Current)
            {
                yield return document.ToItem();
            }
        }
    }

    public Task DeleteItemAsync(
        MigrationRunId runId, MigrationSubject subject, CancellationToken cancellationToken)
    {
        var id = MigrationItemDocument.IdOf(runId, subject);

        return _items.DeleteOneAsync(item => item.Id == id, cancellationToken);
    }

    public async Task<IReadOnlyList<MigrationItemSummary>> ListItemsAsync(
        MigrationRunId runId, CancellationToken cancellationToken)
    {
        var items = await _items.Find(item => item.RunId == runId)
            .Project(item => new { item.Subject, item.Outcome, item.Name, item.Message })
            .ToListAsync(cancellationToken);

        return
        [
            .. items.Select(item => new MigrationItemSummary(
                item.Subject.ToSubject(), item.Outcome, item.Name, item.Message)),
        ];
    }

    public async Task<IReadOnlyDictionary<MigrationRunId, MigrationCounts>> CountItemsAsync(
        IReadOnlyCollection<MigrationRunId> runIds, CancellationToken cancellationToken)
    {
        var groups = await _items.Aggregate()
            .Match(item => runIds.Contains(item.RunId))
            .Group(item => new { item.RunId, item.Outcome }, group => new { group.Key, Count = group.Count() })
            .ToListAsync(cancellationToken);

        return groups
            .GroupBy(group => group.Key.RunId, group => (group.Key.Outcome, group.Count))
            .ToDictionary(run => run.Key, run => ToCounts(run.ToDictionary(count => count.Outcome, count => count.Count)));
    }

    public Task SetExpiryAsync(MigrationRunId runId, Instant? expiresAt, CancellationToken cancellationToken) =>
        _items.UpdateManyAsync(
            item => item.RunId == runId,
            Builders<MigrationItemDocument>.Update.Set(item => item.ExpiresAt, expiresAt),
            cancellationToken: cancellationToken);

    private static MigrationCounts ToCounts(Dictionary<MigrationOutcome, int> counts) =>
        new(
            counts.GetValueOrDefault(MigrationOutcome.Migrated),
            counts.GetValueOrDefault(MigrationOutcome.Failed),
            counts.GetValueOrDefault(MigrationOutcome.Waiting),
            counts.GetValueOrDefault(MigrationOutcome.Reverted),
            counts.GetValueOrDefault(MigrationOutcome.ChangedSince));
}
