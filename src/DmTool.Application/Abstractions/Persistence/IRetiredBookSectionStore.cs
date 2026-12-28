using DmTool.Domain.Compendium;

namespace DmTool.Application.Abstractions.Persistence;

public interface IRetiredBookSectionStore
{
    Task<IReadOnlyList<RetiredBookSection>> ListRetiredAsync(ContentPackId packId, CancellationToken cancellationToken);

    Task DeleteAsync(
        ContentPackId packId, IReadOnlyCollection<BookSectionId> ids, CancellationToken cancellationToken);

    Task RestoreMissingAsync(IReadOnlyCollection<RetiredBookSection> sections, CancellationToken cancellationToken);
}
