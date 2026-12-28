using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.Links.Queries.ListCampaignLinkTargets;

public sealed record ListCampaignLinkTargetsQuery(CampaignId CampaignId, bool AsPlayers = false) : IQuery<IReadOnlyList<LinkTargetResponse>>;
