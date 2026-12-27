using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Authorization;
using DmTool.Domain.Compendium;
using Mediator;

namespace DmTool.Application.Compendium.Queries.GetCompendiumEntries;

[AllowWithoutResourceAuthorization("The compendium is no user data; ICompendiumSourceAccess checks the campaign and decides which books are open.")]
public sealed class GetCompendiumEntriesQueryHandler(
    CompendiumEntryLookup lookup,
    EntryReplacementCatalog replacements,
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

        var found = await lookup.FindAsync(ids, cancellationToken);
        CompendiumEntry[] entries = [.. ids.Where(found.ContainsKey).Select(id => found[id]).DistinctBy(entry => entry.Id)];

        var labels = await facetCatalog.LoadAsync(entries.Select(entry => entry.SystemId), query.Locale, cancellationToken);
        var rarities = await rarityCatalog.LoadAsync(entries, query.CampaignId, query.Locale, cancellationToken);
        var targets = await EntryTargets.LoadAsync(
            lookup, labels.EntryValues(entries.Select(entry => entry.Read(access))), access, query.Locale, cancellationToken);

        var responses = new List<CompendiumEntryResponse>(entries.Length);
        foreach (var entry in entries)
        {
            var renamed = await replacements.LoadAsync(entry.SystemId, plugin: null, cancellationToken);
            responses.Add(entry.ToResponse(access, query.Locale, labels, targets, rarities, renamed.ReplacedBy(entry.Id)));
        }

        return responses;
    }
}
