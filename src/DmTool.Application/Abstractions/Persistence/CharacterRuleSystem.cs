using DmTool.Domain.Campaigns;
using DmTool.Domain.Migrations;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Abstractions.Persistence;

public sealed record CharacterRuleSystem(
    RuleSystemId SystemId, int Major, CampaignId? CampaignId, RefusedMigrations Refused);
