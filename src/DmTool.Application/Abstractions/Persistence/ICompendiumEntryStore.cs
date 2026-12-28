using DmTool.Domain.Compendium;

namespace DmTool.Application.Abstractions.Persistence;

public interface ICompendiumEntryStore
{
    Task<bool> ExistsAsync(CompendiumEntryId id, CancellationToken cancellationToken);

    Task SaveAsync(IReadOnlyCollection<CompendiumEntry> entries, CancellationToken cancellationToken);

    Task DeleteAsync(CompendiumEntryId id, CancellationToken cancellationToken);

    Task RestoreMissingLayersAsync(
        CompendiumEntryId id, IReadOnlyCollection<EntryLayer> layers, CancellationToken cancellationToken);
}
