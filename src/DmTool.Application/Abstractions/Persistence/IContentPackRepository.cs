using DmTool.Domain.Compendium;

namespace DmTool.Application.Abstractions.Persistence;

public interface IContentPackRepository
{
    Task<ContentPack?> FindByIdAsync(ContentPackId id, CancellationToken cancellationToken);

    Task<IReadOnlyList<ContentPack>> ListAsync(CancellationToken cancellationToken);

    Task<IReadOnlyDictionary<BookId, int>> CountEntriesBySourceAsync(CancellationToken cancellationToken);

    Task SaveAsync(ContentPack pack, CancellationToken cancellationToken);

    Task DeleteAsync(ContentPackId id, CancellationToken cancellationToken);
}
