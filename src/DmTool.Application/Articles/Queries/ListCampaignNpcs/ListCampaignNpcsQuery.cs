using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.Articles.Queries.ListCampaignNpcs;

public sealed record ListCampaignNpcsQuery(CampaignId CampaignId) : IQuery<IReadOnlyList<NpcSummaryResponse>>;
