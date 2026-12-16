using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.Campaigns.Queries.GetCampaign;

public sealed record GetCampaignQuery(CampaignId CampaignId) : IQuery<CampaignResponse>;
