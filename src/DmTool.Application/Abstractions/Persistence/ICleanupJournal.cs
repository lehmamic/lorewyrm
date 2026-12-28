using DmTool.Application.Cleanup;
using DmTool.Domain.Cleanups;

namespace DmTool.Application.Abstractions.Persistence;

public interface ICleanupJournal
{
    Task AddAsync(StartedCleanup cleanup, CleanedUpItem item, CancellationToken cancellationToken);

    Task<JournaledCleanup?> FindAsync(CleanupId id, CancellationToken cancellationToken);

    Task DeleteAsync(CleanupId id, CancellationToken cancellationToken);
}
