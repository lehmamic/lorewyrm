using DmTool.Domain.Compendium;
using DmTool.Domain.Images;

namespace DmTool.Application.Abstractions.Persistence;

public interface ICompendiumRepository
{
    Task<CompendiumPage> SearchAsync(CompendiumSearch search, CancellationToken cancellationToken);

    Task<IReadOnlyList<CompendiumEntry>> FindByIdsAsync(
        IReadOnlyCollection<CompendiumEntryId> ids, CancellationToken cancellationToken);

    Task<IReadOnlyList<CompendiumEntry>> ListByPackAsync(ContentPackId packId, CancellationToken cancellationToken);

    Task<IReadOnlyList<CompendiumEntry>> ListByImageAsync(ImageId imageId, CancellationToken cancellationToken);

    Task SaveAsync(IReadOnlyCollection<CompendiumEntry> entries, CancellationToken cancellationToken);
}
