namespace DmTool.Application.Migrations;

internal enum MigrationResultKind
{
    StateKept,
    Migrated,
    Failed,
    WaitingForBook,
}
