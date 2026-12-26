using DmTool.Application.Abstractions.Compendium;
using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.Links.Queries.ListCompendiumLinkTargets;

public sealed record ListCompendiumLinkTargetsQuery(
    string SystemId, CampaignId? CampaignId, SourceScope Scope, string Locale)
    : IQuery<IReadOnlyList<CompendiumLinkTargetResponse>>;
