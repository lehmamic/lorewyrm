using DmTool.Domain.Migrations;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.Statblocks;

namespace DmTool.Application.Abstractions.Persistence;

public sealed record StatblockMigrationCandidate(StatblockId Id, PluginVersion StateVersion, MigrationHold? Hold);
