using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Migrations;
using DmTool.Domain.RuleSystems;
using NodaTime;

namespace DmTool.Application.Tests;

internal sealed class InMemoryMigrationRunRepository(IClock clock) : IMigrationRunRepository
{
    private readonly List<MigrationRun> _runs = [];
    private readonly Dictionary<(MigrationRunId, MigrationSubject), MigrationItem> _items = [];

    public IReadOnlyList<MigrationRun> Runs => _runs;

    public IReadOnlyCollection<MigrationItem> Items => _items.Values;

    public Action<MigrationRun>? BeforeUpdate { get; set; }

    public void FinishAll()
    {
        foreach (var run in _runs.Where(run => run.IsMigrating))
        {
            run.Finish(new MigrationCounts(), clock.GetCurrentInstant());
        }
    }

    public Task<bool> AddIfMissingAsync(MigrationRun run, CancellationToken cancellationToken)
    {
        if (_runs.Exists(known => known.Key == run.Key))
        {
            return Task.FromResult(false);
        }

        _runs.Add(run);
        return Task.FromResult(true);
    }

    public Task<MigrationRun?> FindByIdAsync(MigrationRunId id, CancellationToken cancellationToken) =>
        Task.FromResult(_runs.Find(run => run.Id == id));

    public Task<MigrationRun?> FindByKeyAsync(string key, CancellationToken cancellationToken) =>
        Task.FromResult(_runs.Find(run => run.Key == key));

    public Task<IReadOnlyList<MigrationRun>> ListNewestAsync(int limit, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<MigrationRun>>([.. _runs.OrderByDescending(run => run.CreatedAt).Take(limit)]);

    public Task<IReadOnlyList<MigrationRun>> ListReplacementRunsAsync(
        RuleSystemId systemId, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<MigrationRun>>(
            [.. _runs.Where(run => run.ReplacesEntries && run.SystemId == systemId)]);

    public Task UpdateAsync(MigrationRun run, CancellationToken cancellationToken)
    {
        BeforeUpdate?.Invoke(run);
        return Task.CompletedTask;
    }

    public Task<MigrationRun?> ClaimDueAsync(Duration lease, CancellationToken cancellationToken)
    {
        var now = clock.GetCurrentInstant();
        var due = _runs
            .Where(run => (run.IsMigrating || run.Status == MigrationRunStatus.Reverting)
                          && (run.LeasedUntil is null || run.LeasedUntil <= now))
            .OrderBy(run => run.CreatedAt)
            .ThenByDescending(run => run.ReplacesEntries)
            .FirstOrDefault();
        due?.ExtendLease(now + lease);
        return Task.FromResult(due);
    }

    public Task SaveItemAsync(MigrationItem item, CancellationToken cancellationToken)
    {
        _items[(item.RunId, item.Subject)] = item;
        return Task.CompletedTask;
    }

    public Task<MigrationItem?> FindItemAsync(
        MigrationRunId runId, MigrationSubject subject, CancellationToken cancellationToken) =>
        Task.FromResult(_items.GetValueOrDefault((runId, subject)));

    public IAsyncEnumerable<MigrationItem> ReadStateBackupsAsync(CancellationToken cancellationToken) =>
        _items.Values
            .Where(item => item is { Outcome: MigrationOutcome.Migrated } and ({ Character: not null } or { Statblock: not null }))
            .ToAsyncEnumerable();

    public Task DeleteItemAsync(MigrationRunId runId, MigrationSubject subject, CancellationToken cancellationToken)
    {
        _items.Remove((runId, subject));
        return Task.CompletedTask;
    }

    public Task<IReadOnlyList<MigrationItemSummary>> ListItemsAsync(
        MigrationRunId runId, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<MigrationItemSummary>>(
        [
            .. _items.Values
                .Where(item => item.RunId == runId)
                .Select(item => new MigrationItemSummary(item.Subject, item.Outcome, item.Name, item.Message)),
        ]);

    public Task<IReadOnlyDictionary<MigrationRunId, MigrationCounts>> CountItemsAsync(
        IReadOnlyCollection<MigrationRunId> runIds, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyDictionary<MigrationRunId, MigrationCounts>>(
            _items.Values
                .Where(item => runIds.Contains(item.RunId))
                .GroupBy(item => item.RunId)
                .ToDictionary(run => run.Key, run => new MigrationCounts(
                    run.Count(item => item.Outcome == MigrationOutcome.Migrated),
                    run.Count(item => item.Outcome == MigrationOutcome.Failed),
                    run.Count(item => item.Outcome == MigrationOutcome.Waiting),
                    run.Count(item => item.Outcome == MigrationOutcome.Reverted),
                    run.Count(item => item.Outcome == MigrationOutcome.ChangedSince))));

    public Task SetExpiryAsync(MigrationRunId runId, Instant? expiresAt, CancellationToken cancellationToken)
    {
        foreach (var item in _items.Values.Where(item => item.RunId == runId).ToList())
        {
            _items[(runId, item.Subject)] = item with { ExpiresAt = expiresAt };
        }

        return Task.CompletedTask;
    }
}
