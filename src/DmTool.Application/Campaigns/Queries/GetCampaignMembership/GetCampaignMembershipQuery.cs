using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.Campaigns.Queries.GetCampaignMembership;

public sealed record GetCampaignMembershipQuery(CampaignId CampaignId) : IQuery<CampaignMembershipResponse>;
