using System.Text.Json;
using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.RulePlugins.Queries.DescribeCharacterRolls;

public sealed record DescribeCharacterRollsQuery(CampaignId CampaignId, JsonElement Character, string Locale = "en")
    : IQuery<IReadOnlyList<RollDescriptionResponse>>;
