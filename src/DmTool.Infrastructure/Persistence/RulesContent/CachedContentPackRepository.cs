using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Compendium;
using DmTool.Infrastructure.Persistence.Compendium;

namespace DmTool.Infrastructure.Persistence.RulesContent;

internal sealed class CachedContentPackRepository(MongoContentPackRepository stored, RulesContentCache cache) : IContentPackRepository
{
    public async Task<ContentPack?> FindByIdAsync(ContentPackId id, CancellationToken cancellationToken) =>
        (await ListAsync(cancellationToken)).FirstOrDefault(pack => pack.Id == id);

    public Task<IReadOnlyList<ContentPack>> ListAsync(CancellationToken cancellationToken) =>
        cache.GetAsync(ContentKey.Of("packs"), stored.ListAsync, cancellationToken);

    public Task<IReadOnlyDictionary<BookId, int>> CountEntriesBySourceAsync(CancellationToken cancellationToken) =>
        cache.GetAsync(ContentKey.Of("entriesBySource"), stored.CountEntriesBySourceAsync, cancellationToken);

    public Task SaveAsync(ContentPack pack, CancellationToken cancellationToken) =>
        cache.ChangeAsync(() => stored.SaveAsync(pack, cancellationToken));

    public Task DeleteAsync(ContentPackId id, CancellationToken cancellationToken) =>
        cache.ChangeAsync(() => stored.DeleteAsync(id, cancellationToken));
}
