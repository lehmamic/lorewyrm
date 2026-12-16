using Mediator;

namespace DmTool.Application.Campaigns.Queries.ListMyCampaigns;

public sealed record ListMyCampaignsQuery : IQuery<IReadOnlyList<CampaignResponse>>;
