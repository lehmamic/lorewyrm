using DmTool.Domain.Compendium;

namespace DmTool.Application.Abstractions.Persistence;

public interface ICompendiumEntryReader
{
    Task<IReadOnlyList<CompendiumEntry>> FindByIdsAsync(
        IReadOnlyCollection<CompendiumEntryId> ids, CancellationToken cancellationToken);
}
