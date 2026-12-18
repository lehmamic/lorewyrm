using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.Links.Queries.ListCompendiumLinkTargets;

public sealed record ListCompendiumLinkTargetsQuery(CampaignId CampaignId, string Locale = "en")
    : IQuery<IReadOnlyList<CompendiumLinkTargetResponse>>;
