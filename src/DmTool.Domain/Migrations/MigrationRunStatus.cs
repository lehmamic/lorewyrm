namespace DmTool.Domain.Migrations;

public enum MigrationRunStatus
{
    Pending,
    Running,
    Completed,
    Reverting,
    Reverted,
}
