namespace DmTool.Domain.Migrations;

public sealed record MigrationCounts(int Migrated = 0, int Failed = 0, int Waiting = 0, int Reverted = 0, int ChangedSince = 0);
