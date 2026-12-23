using DmTool.Domain.RulePlugins;
using NodaTime;

namespace DmTool.Domain.Migrations;

public sealed record MigrationHold(
    PluginVersion Target, MigrationHoldReason Reason, Instant Since, MigrationRunId? RunId = null)
{
    public bool Allows(PluginVersion target) => Reason == MigrationHoldReason.WaitingForBook || target != Target;

    public bool IsSameAs(MigrationHold? other) => other is not null && other.Target == Target && other.Reason == Reason;
}
