using DmTool.Application.Abstractions.Compendium;
using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.Compendium.Queries.SearchCompendium;

public sealed record SearchCompendiumQuery(
    string SystemId,
    IReadOnlyList<string>? Types = null,
    string? Text = null,
    string Locale = "en",
    int Offset = 0,
    int Limit = SearchCompendiumQuery.DefaultLimit,
    CampaignId? CampaignId = null,
    IReadOnlyList<SearchCompendiumFacet>? Facets = null,
    IReadOnlyList<string>? Tags = null,
    IReadOnlyList<string>? AnyTags = null,
    SourceScope Scope = SourceScope.Reader,
    bool HideUnlisted = false,
    bool OnlyRollTables = false)
    : IQuery<CompendiumPageResponse>
{
    public const int DefaultLimit = 50;
    public const int MaxLimit = 200;
}
