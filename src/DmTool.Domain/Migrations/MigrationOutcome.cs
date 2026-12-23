namespace DmTool.Domain.Migrations;

public enum MigrationOutcome
{
    Migrated,
    Failed,
    Waiting,
    Reverted,
    ChangedSince,
}
