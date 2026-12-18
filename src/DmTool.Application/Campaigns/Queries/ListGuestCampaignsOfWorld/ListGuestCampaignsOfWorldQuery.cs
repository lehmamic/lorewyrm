using DmTool.Domain.Worlds;
using Mediator;

namespace DmTool.Application.Campaigns.Queries.ListGuestCampaignsOfWorld;

public sealed record ListGuestCampaignsOfWorldQuery(WorldId WorldId) : IQuery<IReadOnlyList<CampaignResponse>>;
