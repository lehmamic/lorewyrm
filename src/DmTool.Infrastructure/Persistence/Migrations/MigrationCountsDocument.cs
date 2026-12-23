using DmTool.Domain.Migrations;

namespace DmTool.Infrastructure.Persistence.Migrations;

internal sealed record MigrationCountsDocument(int Migrated, int Failed, int Waiting, int Reverted, int ChangedSince)
{
    public static MigrationCountsDocument From(MigrationCounts counts) =>
        new(counts.Migrated, counts.Failed, counts.Waiting, counts.Reverted, counts.ChangedSince);

    public MigrationCounts ToCounts() => new(Migrated, Failed, Waiting, Reverted, ChangedSince);
}
