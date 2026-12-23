using DmTool.Domain.Migrations;
using NodaTime;

namespace DmTool.Application.Migrations;

public sealed record MigrationHoldResponse(MigrationHoldReason Reason, string TargetVersion, Instant Since)
{
    public static MigrationHoldResponse? From(MigrationHold? hold) =>
        hold is null ? null : new MigrationHoldResponse(hold.Reason, hold.Target.Value, hold.Since);
}
