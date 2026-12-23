using DmTool.Domain.Migrations;
using DmTool.Domain.RulePlugins;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Migrations;

internal sealed record MigrationHoldDocument(
    string Target, MigrationHoldReason Reason, Instant Since, MigrationRunId? RunId = null)
{
    public static MigrationHoldDocument? From(MigrationHold? hold) =>
        hold is null ? null : new(hold.Target.Value, hold.Reason, hold.Since, hold.RunId);

    public MigrationHold ToHold() => new(PluginVersion.From(Target), Reason, Since, RunId);
}
