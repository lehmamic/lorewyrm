using DmTool.Application.Migrations;
using DmTool.Domain.Migrations;

namespace DmTool.Server.GraphQL.Migrations;

[GraphQLName("MigrationItem")]
public sealed record MigrationItemModel(
    MigrationSubjectKind Kind,
    [property: GraphQLDescription("Id of the character or stat block, only to tell items apart.")] Guid SubjectId,
    MigrationOutcome Outcome,
    string? Name,
    string? Message)
{
    public static MigrationItemModel From(MigrationItemResponse item) =>
        new(item.Kind, item.SubjectId, item.Outcome, item.Name, item.Message);
}
