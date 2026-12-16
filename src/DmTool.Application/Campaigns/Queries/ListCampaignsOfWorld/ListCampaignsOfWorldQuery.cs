using DmTool.Domain.Worlds;
using Mediator;

namespace DmTool.Application.Campaigns.Queries.ListCampaignsOfWorld;

public sealed record ListCampaignsOfWorldQuery(WorldId WorldId) : IQuery<IReadOnlyList<CampaignResponse>>;
