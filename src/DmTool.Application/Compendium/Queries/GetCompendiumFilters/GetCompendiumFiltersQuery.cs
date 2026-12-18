using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.Compendium.Queries.GetCompendiumFilters;

public sealed record GetCompendiumFiltersQuery(
    string SystemId, string? Type = null, string Locale = "en", CampaignId? CampaignId = null)
    : IQuery<CompendiumFiltersResponse>;
