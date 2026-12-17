using System.Text.Json;
using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.RulePlugins.Queries.ResolveRoll;

public sealed record ResolveRollQuery(CampaignId CampaignId, JsonElement Request, int Seed, string Locale = "en")
    : IQuery<RuleResultResponse>;
