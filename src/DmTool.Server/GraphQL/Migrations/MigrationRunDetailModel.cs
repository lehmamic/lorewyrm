using DmTool.Application.Migrations;

namespace DmTool.Server.GraphQL.Migrations;

[GraphQLName("MigrationRunDetail")]
public sealed record MigrationRunDetailModel(
    MigrationRunModel Run,
    [property: GraphQLDescription("What failed, waits for a book or was changed since the run. Deleted together with the backups.")]
    IReadOnlyList<MigrationItemModel> Items)
{
    public static MigrationRunDetailModel From(MigrationRunDetailResponse detail) =>
        new(MigrationRunModel.From(detail.Run), [.. detail.Items.Select(MigrationItemModel.From)]);
}
