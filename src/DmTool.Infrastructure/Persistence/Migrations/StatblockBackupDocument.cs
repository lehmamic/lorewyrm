using DmTool.Domain.Migrations;
using DmTool.Domain.RulePlugins;

namespace DmTool.Infrastructure.Persistence.Migrations;

internal sealed record StatblockBackupDocument(string Data, string StateVersion)
{
    public static StatblockBackupDocument From(StatblockBackup backup) => new(backup.Data, backup.StateVersion.Value);

    public StatblockBackup ToBackup() => new(Data, PluginVersion.From(StateVersion));
}
