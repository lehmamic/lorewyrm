using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Cleanup;
using DmTool.Domain.Cleanups;

namespace DmTool.Application.Tests;

internal sealed class InMemoryCleanupJournal : ICleanupJournal
{
    private readonly List<(StartedCleanup Cleanup, CleanedUpItem Item)> _items = [];

    public IReadOnlyList<CleanedUpItem> Items => [.. _items.Select(item => item.Item)];

    public Task AddAsync(StartedCleanup cleanup, CleanedUpItem item, CancellationToken cancellationToken)
    {
        _items.Add((cleanup, item));
        return Task.CompletedTask;
    }

    public Task<JournaledCleanup?> FindAsync(CleanupId id, CancellationToken cancellationToken)
    {
        var items = _items.Where(item => item.Cleanup.Id == id).ToArray();
        return Task.FromResult(
            items.Length == 0 ? null : new JournaledCleanup(items[0].Cleanup.StartedAt, [.. items.Select(item => item.Item)]));
    }

    public Task DeleteAsync(CleanupId id, CancellationToken cancellationToken)
    {
        _items.RemoveAll(item => item.Cleanup.Id == id);
        return Task.CompletedTask;
    }
}
