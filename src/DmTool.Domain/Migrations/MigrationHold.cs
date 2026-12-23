using DmTool.Domain.RulePlugins;
using NodaTime;

namespace DmTool.Domain.Migrations;

public sealed record MigrationHold(
    PluginVersion Target, MigrationHoldReason Reason, Instant Since, MigrationRunId? RunId = null)
{
    public bool IsRefusal => Reason != MigrationHoldReason.WaitingForBook;

    public bool Refuses(PluginVersion target) => IsRefusal && target <= Target;

    public bool HasTakenBack(PluginVersion target) => Reason == MigrationHoldReason.TakenBack && target <= Target;

    public MigrationHold KeepHigherTargetOf(MigrationHold? former) =>
        former is { IsRefusal: true } && former.Target > Target ? this with { Target = former.Target } : this;

    public bool IsSameAs(MigrationHold? other) => other is not null && other.Target == Target && other.Reason == Reason;
}
