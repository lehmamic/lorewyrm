using DmTool.Domain.Characters;
using DmTool.Domain.Migrations;
using DmTool.Domain.RulePlugins;

namespace DmTool.Application.Abstractions.Persistence;

public sealed record CharacterMigrationCandidate(
    CharacterId Id, PluginVersion StateVersion, RefusedMigrations Refused);
