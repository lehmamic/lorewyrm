using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Compendium;

namespace DmTool.Application.Tests;

internal sealed class InMemoryContentPackRepository : IContentPackRepository
{
    private readonly Dictionary<ContentPackId, ContentPack> _packs = [];

    public int SavedCount { get; private set; }

    public Task<ContentPack?> FindByIdAsync(ContentPackId id, CancellationToken cancellationToken) =>
        Task.FromResult(_packs.GetValueOrDefault(id));

    public Task<IReadOnlyList<ContentPack>> ListAsync(CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<ContentPack>>([.. _packs.Values]);

    public Dictionary<BookId, int> EntryCounts { get; } = [];

    public Task<IReadOnlyDictionary<BookId, int>> CountEntriesBySourceAsync(CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyDictionary<BookId, int>>(EntryCounts);

    public Task SaveAsync(ContentPack pack, CancellationToken cancellationToken)
    {
        _packs[pack.Id] = pack;
        SavedCount++;
        return Task.CompletedTask;
    }

    public Task DeleteAsync(ContentPackId id, CancellationToken cancellationToken)
    {
        _packs.Remove(id);
        return Task.CompletedTask;
    }
}
