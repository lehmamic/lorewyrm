using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Application.RulePlugins;
using Mediator;

namespace DmTool.Application.Compendium.Queries.GetCompendiumFilters;

[AllowWithoutResourceAuthorization("The compendium is no user data; ICompendiumSourceAccess checks the campaign and decides which books are open.")]
public sealed class GetCompendiumFiltersQueryHandler(
    ICompendiumRepository compendium,
    ICompendiumSourceAccess sourceAccess,
    FacetCatalog facetCatalog,
    CompendiumEntryLookup lookup,
    ICampaignRepository campaigns,
    RulePluginSelection plugins)
    : IQueryHandler<GetCompendiumFiltersQuery, CompendiumFiltersResponse>
{
    public async ValueTask<CompendiumFiltersResponse> Handle(
        GetCompendiumFiltersQuery query, CancellationToken cancellationToken)
    {
        var systemId = CompendiumSystemIds.Parse(query.SystemId);
        var access = await sourceAccess.GetAsync(query.CampaignId, SourceScope.Reader, cancellationToken);
        var counts = await compendium.CountAsync(systemId, access, query.Type, cancellationToken);
        var labels = await facetCatalog.LoadAsync([systemId], query.Locale, cancellationToken);

        CompendiumFiltersResponse Response(IReadOnlyList<CompendiumFacetResponse> facets) => new(
            [
                .. counts.Types.OrderBy(type => type.Key, StringComparer.Ordinal)
                    .Select(type => new CompendiumTypeResponse(type.Key, type.Value.All, type.Value.Listed)),
            ],
            facets);

        if (query.Type is not { } type)
        {
            return Response([]);
        }

        var targets = await EntryTargets.LoadAsync(
            lookup, labels.EntryValues(systemId, type, counts.Facets.Keys), access, query.Locale, cancellationToken);
        var campaign = query.CampaignId is { } campaignId
            ? await campaigns.LoadLiveAsync(campaignId, cancellationToken)
            : null;
        var plugin = await plugins.ResolveAsync(systemId, campaign, cancellationToken);

        return Response(labels.Filters(
            systemId, type, counts.Facets, targets, EntryViewRelations.Of(plugin).For(type).FirstOrDefault()?.Facet));
    }
}
