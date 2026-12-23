using DmTool.Application.Characters;
using DmTool.Domain.Migrations;
using DmTool.Domain.RulePlugins;

namespace DmTool.Application.Migrations;

internal sealed record CharacterMigration(
    PluginVersion Target,
    MigrationResultKind Kind,
    CharacterBackup? Migrated = null,
    string? Message = null,
    IReadOnlyList<LockedEntry>? Locked = null);
