using DmTool.Domain.Migrations;
using DmTool.Domain.RuleSystems;
using NodaTime;

namespace DmTool.Application.Abstractions.Persistence;

public interface IMigrationRunRepository
{
    Task<bool> AddIfMissingAsync(MigrationRun run, CancellationToken cancellationToken);

    Task<MigrationRun?> FindByIdAsync(MigrationRunId id, CancellationToken cancellationToken);

    Task<MigrationRun?> FindByKeyAsync(string key, CancellationToken cancellationToken);

    Task<IReadOnlyList<MigrationRun>> ListNewestAsync(int limit, CancellationToken cancellationToken);

    Task<IReadOnlyList<MigrationRun>> ListReplacementRunsAsync(RuleSystemId systemId, CancellationToken cancellationToken);

    Task UpdateAsync(MigrationRun run, CancellationToken cancellationToken);

    Task<MigrationRun?> ClaimDueAsync(Duration lease, CancellationToken cancellationToken);

    Task SaveItemAsync(MigrationItem item, CancellationToken cancellationToken);

    Task<MigrationItem?> FindItemAsync(MigrationRunId runId, MigrationSubject subject, CancellationToken cancellationToken);

    // The items of migrated characters and stat blocks that can still be taken back
    IAsyncEnumerable<MigrationItem> ReadStateBackupsAsync(CancellationToken cancellationToken);

    Task DeleteItemAsync(MigrationRunId runId, MigrationSubject subject, CancellationToken cancellationToken);

    Task<IReadOnlyList<MigrationItemSummary>> ListItemsAsync(MigrationRunId runId, CancellationToken cancellationToken);

    Task<IReadOnlyDictionary<MigrationRunId, MigrationCounts>> CountItemsAsync(
        IReadOnlyCollection<MigrationRunId> runIds, CancellationToken cancellationToken);

    Task SetExpiryAsync(MigrationRunId runId, Instant? expiresAt, CancellationToken cancellationToken);
}
