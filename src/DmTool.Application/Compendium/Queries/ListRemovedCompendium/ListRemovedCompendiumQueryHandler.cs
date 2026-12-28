using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Compendium;
using DmTool.Domain.Migrations;
using Mediator;

namespace DmTool.Application.Compendium.Queries.ListRemovedCompendium;

public sealed class ListRemovedCompendiumQueryHandler(
    ICompendiumRepository compendium,
    IContentPackRepository packs,
    ICompendiumSourceAccess sourceAccess,
    EntryReferenceScanner scanner,
    IAuthorizationPolicy policy)
    : IQueryHandler<ListRemovedCompendiumQuery, RemovedCompendiumResponse>
{
    public async ValueTask<RemovedCompendiumResponse> Handle(
        ListRemovedCompendiumQuery query, CancellationToken cancellationToken)
    {
        policy.EnsureAdministrator();

        var access = await sourceAccess.GetAsync(campaignId: null, SourceScope.Reader, cancellationToken);
        var removed = RemovedContent.Of(
            await compendium.ListWithRemovedLayersAsync(cancellationToken),
            await packs.ListAsync(cancellationToken),
            access,
            query.Locale);
        var wanted = removed.Entries.Concat(removed.Layers).Concat(removed.Packs)
            .SelectMany(subject => subject.EntryNames.Keys)
            .ToHashSet(StringComparer.Ordinal);
        var hits = (await scanner.ScanAsync(wanted, cancellationToken)
                .Select(hit => (hit.EntryId, Object: (hit.Place, hit.Kind, hit.Id)))
                .ToArrayAsync(cancellationToken))
            .ToLookup(hit => hit.EntryId, hit => hit.Object, StringComparer.Ordinal);

        return new RemovedCompendiumResponse(Rows(removed.Entries), Rows(removed.Layers), Rows(removed.Packs));

        IReadOnlyList<RemovedContentResponse> Rows(IReadOnlyList<RemovedSubject> subjects) =>
        [
            .. subjects
                .Select(subject => new RemovedContentResponse(
                    subject.EntryId,
                    subject.PackId,
                    subject.PackIds,
                    subject.Name,
                    subject.RemovedAt,
                    Count(subject.EntryNames.Keys.SelectMany(id => hits[id]))))
                .OrderByDescending(row => row.References.Total)
                .ThenBy(row => row.Name, StringComparer.OrdinalIgnoreCase)
                .ThenBy(row => row.EntryId, StringComparer.Ordinal)
                .ThenBy(row => row.PackId, StringComparer.Ordinal),
        ];
    }

    private static ReferenceCountsResponse Count(
        IEnumerable<(CompendiumReferencePlace Place, MigrationSubjectKind Kind, Guid Id)> found)
    {
        var objects = found.Distinct().CountBy(reference => reference.Place).ToDictionary();
        return new ReferenceCountsResponse(
            objects.GetValueOrDefault(CompendiumReferencePlace.Character),
            objects.GetValueOrDefault(CompendiumReferencePlace.Statblock),
            objects.GetValueOrDefault(CompendiumReferencePlace.Loot),
            objects.GetValueOrDefault(CompendiumReferencePlace.Encounter),
            objects.GetValueOrDefault(CompendiumReferencePlace.MarkdownLink));
    }
}
