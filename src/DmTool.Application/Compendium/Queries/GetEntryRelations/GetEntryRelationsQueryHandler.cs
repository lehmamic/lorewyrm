using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;
using Mediator;

namespace DmTool.Application.Compendium.Queries.GetEntryRelations;

[AllowWithoutResourceAuthorization("The compendium is no user data; ICompendiumSourceAccess checks the campaign and decides which books are open.")]
public sealed class GetEntryRelationsQueryHandler(
    ICompendiumRepository compendium,
    CompendiumEntryLookup lookup,
    EntryReplacementCatalog replacements,
    ICompendiumSourceAccess sourceAccess,
    FacetCatalog facetCatalog,
    ICampaignRepository campaigns,
    RulePluginSelection plugins)
    : IQueryHandler<GetEntryRelationsQuery, IReadOnlyList<EntryRelationsResponse>>
{
    private const int MaxListed = 12;

    public async ValueTask<IReadOnlyList<EntryRelationsResponse>> Handle(
        GetEntryRelationsQuery query, CancellationToken cancellationToken)
    {
        var access = await sourceAccess.GetAsync(query.CampaignId, query.Scope, cancellationToken);
        var preferring = access.Preferring(query.PreferredSource);
        var ids = CompendiumEntryIds.Parse(query.Ids, GetEntryRelationsQuery.MaxIds);
        var found = await lookup.FindAsync(ids, cancellationToken);
        Subject[] subjects =
        [
            .. ids.Where(found.ContainsKey)
                .Select(id => new Subject(id, found[id].Read(preferring), found[id].IsRemoved))
                .Where(subject => !subject.Entry.Restricted),
        ];
        if (subjects.Length == 0)
        {
            return [];
        }

        var campaign = query.CampaignId is { } campaignId
            ? await campaigns.LoadLiveAsync(campaignId, cancellationToken)
            : null;
        var labels = await facetCatalog.LoadAsync(subjects.Select(subject => subject.Entry.SystemId), query.Locale, cancellationToken);
        var targets = await EntryTargets.LoadAsync(
            lookup, labels.EntryValues(subjects.Select(subject => subject.Entry)), access, query.Locale, cancellationToken);

        var relations = subjects.ToDictionary(subject => subject.RequestedId, _ => new List<EntryRelationResponse>());
        foreach (var system in subjects.GroupBy(subject => subject.Entry.SystemId))
        {
            var declared = EntryViewRelations.Of(await plugins.ResolveAsync(system.Key, campaign, cancellationToken));
            foreach (var subject in system)
            {
                relations[subject.RequestedId].AddRange(Forward(subject.Entry, declared, labels, targets, query.Locale));
            }

            await AddReverseAsync(system.Key, [.. system], declared, labels, access, query.Locale, relations, cancellationToken);
        }

        return [.. subjects.Select(subject => new EntryRelationsResponse(subject.RequestedId.Value, relations[subject.RequestedId]))];
    }

    private static IEnumerable<EntryRelationResponse> Forward(
        EntryReading entry, EntryViewRelations declared, FacetLabels labels, EntryTargets targets, string locale)
    {
        foreach (var relation in declared.For(entry.Type))
        {
            if (labels.Find(entry.SystemId, entry.Type, relation.Facet) is not { } facet)
            {
                continue;
            }

            EntryRelationValueResponse[] values =
                [.. labels.ValuesOf(facet, entry, targets).Select(value => new EntryRelationValueResponse(value.Label, value.EntryId))];
            if (values.Length > 0)
            {
                yield return new EntryRelationResponse(
                    facet.Key,
                    facet.Key,
                    relation.Label?.Resolve(locale, LocalizedText.Fallback).Text ?? facet.Label(locale),
                    values,
                    values.Length,
                    List: null);
            }
        }
    }

    private async Task AddReverseAsync(
        RuleSystemId systemId,
        IReadOnlyList<Subject> subjects,
        EntryViewRelations declared,
        FacetLabels labels,
        SourceAccess access,
        string locale,
        Dictionary<CompendiumEntryId, List<EntryRelationResponse>> relations,
        CancellationToken cancellationToken)
    {
        var renamed = await replacements.LoadAsync(systemId, plugin: null, cancellationToken);
        foreach (var (type, relation) in declared.Declared)
        {
            if (relation.ReverseLabel is not { } label
                || labels.Find(systemId, type, relation.Facet) is not { EntryType: { } entryType })
            {
                continue;
            }

            var named = subjects
                .Where(subject => !subject.IsRemoved && subject.Entry.Type == entryType)
                .Select(subject => (
                    Subject: subject,
                    Values: renamed.ReplacedBy(subject.Entry.Id)
                        .Prepend(subject.Entry.Id.Value)
                        .Select(id => new EntryFacet(relation.Facet, id))
                        .ToHashSet()))
                .ToArray();
            if (named.Length == 0)
            {
                continue;
            }

            var related = await compendium.ListRelatedAsync(
                systemId, access, type, [.. named.SelectMany(item => item.Values).Distinct()], cancellationToken);
            foreach (var (subject, values) in named)
            {
                RelatedEntry[] naming = [.. related.Where(entry => entry.Facets.Any(values.Contains))];
                if (naming.Length == 0)
                {
                    continue;
                }

                var isListed = naming.Length <= MaxListed;
                relations[subject.RequestedId].Add(new EntryRelationResponse(
                    $"{type}.{relation.Facet}",
                    Facet: null,
                    label.Resolve(locale, LocalizedText.Fallback).Text,
                    isListed
                        ?
                        [
                            .. naming
                                .Select(entry => new EntryRelationValueResponse(
                                    entry.Name.Resolve(locale, entry.OriginalLanguage).Text, entry.Id.Value))
                                .OrderBy(value => value.Label, StringComparer.InvariantCultureIgnoreCase)
                                .ThenBy(value => value.EntryId, StringComparer.Ordinal),
                        ]
                        : [],
                    naming.Length,
                    isListed ? null : new EntryRelationListResponse(type, relation.Facet, subject.Entry.Id.Value)));
            }
        }
    }

    private sealed record Subject(CompendiumEntryId RequestedId, EntryReading Entry, bool IsRemoved);
}
