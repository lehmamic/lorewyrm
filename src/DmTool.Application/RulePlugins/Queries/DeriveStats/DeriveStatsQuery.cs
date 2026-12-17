using System.Text.Json;
using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.RulePlugins.Queries.DeriveStats;

public sealed record DeriveStatsQuery(CampaignId CampaignId, JsonElement Character, string Locale = "en")
    : IQuery<RuleResultResponse>;
