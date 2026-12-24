using DmTool.Domain.Characters;
using DmTool.Domain.Statblocks;
using NodaTime;

namespace DmTool.Domain.Migrations;

public sealed record MigrationItem(
    MigrationRunId RunId,
    MigrationSubject Subject,
    MigrationOutcome Outcome,
    string? Name,
    string? Message = null,
    CharacterBackup? Character = null,
    StatblockBackup? Statblock = null,
    string? Fingerprint = null,
    Instant? ExpiresAt = null,
    ReferenceBackup? References = null)
{
    public static MigrationItem Migrated(MigrationRunId runId, CharacterBackup backup, Character migrated) =>
        new(
            runId,
            MigrationSubject.Of(migrated.Id),
            MigrationOutcome.Migrated,
            migrated.Name,
            Character: backup,
            Fingerprint: CharacterBackup.Of(migrated).Fingerprint);

    public static MigrationItem Migrated(MigrationRunId runId, StatblockBackup backup, Statblock migrated) =>
        new(
            runId,
            MigrationSubject.Of(migrated.Id),
            MigrationOutcome.Migrated,
            migrated.Name,
            Statblock: backup,
            Fingerprint: StatblockBackup.Of(migrated).Fingerprint);
}
