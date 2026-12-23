using DmTool.Domain.Migrations;
using DmTool.Domain.RulePlugins;

namespace DmTool.Application.Migrations;

internal sealed record StatblockMigration(
    PluginVersion Target, MigrationResultKind Kind, StatblockBackup? Migrated = null, string? Message = null);
