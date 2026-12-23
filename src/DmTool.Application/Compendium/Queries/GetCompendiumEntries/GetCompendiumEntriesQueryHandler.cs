using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Compendium.Queries.GetCompendiumEntries;

[AllowWithoutResourceAuthorization("The compendium is no user data; ICompendiumSourceAccess checks the campaign and decides which books are open.")]
public sealed class GetCompendiumEntriesQueryHandler(
    ICompendiumRepository compendium,
    ICompendiumSourceAccess sourceAccess,
    FacetCatalog facetCatalog,
    RarityCatalog rarityCatalog)
    : IQueryHandler<GetCompendiumEntriesQuery, IReadOnlyList<CompendiumEntryResponse>>
{
    public async ValueTask<IReadOnlyList<CompendiumEntryResponse>> Handle(
        GetCompendiumEntriesQuery query, CancellationToken cancellationToken)
    {
        var access = (await sourceAccess.GetAsync(query.CampaignId, query.Scope, cancellationToken)).Preferring(query.PreferredSource);
        var ids = CompendiumEntryIds.Parse(query.Ids, GetCompendiumEntriesQuery.MaxIds);
        if (ids.Count == 0)
        {
            return [];
        }

        var found = (await compendium.FindByIdsAsync(ids, cancellationToken)).ToDictionary(entry => entry.Id);

        var labels = await facetCatalog.LoadAsync(
            found.Values.Select(entry => entry.SystemId), query.Locale, cancellationToken);
        var rarities = await rarityCatalog.LoadAsync(found.Values, query.CampaignId, query.Locale, cancellationToken);

        return
        [
            .. ids.Where(found.ContainsKey).Select(id => found[id].ToResponse(access, query.Locale, labels, rarities)),
        ];
    }
}
