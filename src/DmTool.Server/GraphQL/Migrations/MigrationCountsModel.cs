using DmTool.Domain.Migrations;

namespace DmTool.Server.GraphQL.Migrations;

[GraphQLName("MigrationCounts")]
public sealed record MigrationCountsModel(int Migrated, int Failed, int Waiting, int Reverted, int ChangedSince)
{
    public static MigrationCountsModel From(MigrationCounts counts) =>
        new(counts.Migrated, counts.Failed, counts.Waiting, counts.Reverted, counts.ChangedSince);
}
