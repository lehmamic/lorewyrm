using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.Statblocks.Queries.ListCampaignStatblocks;

public sealed record ListCampaignStatblocksQuery(CampaignId CampaignId) : IQuery<IReadOnlyList<StatblockResponse>>;
