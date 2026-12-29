using DmTool.Domain.Campaigns;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Abstractions.Persistence;

public sealed record CampaignRuleSystem(CampaignId Id, RuleSystemId SystemId, int Major, bool IsDeleted);
