using DmTool.Application.Migrations;
using DmTool.Domain.Migrations;
using NodaTime;

namespace DmTool.Server.GraphQL.Migrations;

[GraphQLName("MigrationHold")]
[GraphQLDescription("Why the values still belong to an older version of the rule plugin. Until it is resolved the choices are locked.")]
public sealed record MigrationHoldModel(MigrationHoldReason Reason, string TargetVersion, Instant Since)
{
    public static MigrationHoldModel? From(MigrationHoldResponse? hold) =>
        hold is null ? null : new(hold.Reason, hold.TargetVersion, hold.Since);
}
