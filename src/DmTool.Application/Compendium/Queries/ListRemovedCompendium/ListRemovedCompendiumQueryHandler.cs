using DmTool.Application.Authorization;
using DmTool.Domain.Compendium;
using Mediator;

namespace DmTool.Application.Compendium.Queries.ListRemovedCompendium;

public sealed class ListRemovedCompendiumQueryHandler(CompendiumUsage usage, IAuthorizationPolicy policy)
    : IQueryHandler<ListRemovedCompendiumQuery, RemovedCompendiumResponse>
{
    public async ValueTask<RemovedCompendiumResponse> Handle(
        ListRemovedCompendiumQuery query, CancellationToken cancellationToken)
    {
        policy.EnsureAdministrator();

        var content = await usage.LoadAsync(query.Locale, cancellationToken);
        return new RemovedCompendiumResponse(
            Rows(content.Removed.Entries), Rows(content.Removed.Layers), Rows(content.Removed.Packs));

        IReadOnlyList<RemovedContentResponse> Rows(IReadOnlyList<RemovedSubject> subjects) =>
        [
            .. subjects
                .Select(subject => new RemovedContentResponse(
                    subject.EntryId,
                    subject.PackId,
                    subject.PackIds,
                    subject.Name,
                    subject.RemovedAt,
                    Count(content.ObjectsOf(subject), content.ContentOf(subject).Count),
                    content.IsUsed(subject),
                    content.ChoiceFor(subject)))
                .OrderByDescending(row => row.References.Total)
                .ThenBy(row => row.Name, StringComparer.OrdinalIgnoreCase)
                .ThenBy(row => row.EntryId, StringComparer.Ordinal)
                .ThenBy(row => row.PackId, StringComparer.Ordinal),
        ];
    }

    private static ReferenceCountsResponse Count(IEnumerable<EntryReferenceHit> found, int contents)
    {
        var objects = found.Select(hit => (hit.Place, hit.Kind, hit.Id)).Distinct()
            .CountBy(reference => reference.Place)
            .ToDictionary();
        return new ReferenceCountsResponse(
            objects.GetValueOrDefault(CompendiumReferencePlace.Character),
            objects.GetValueOrDefault(CompendiumReferencePlace.Statblock),
            objects.GetValueOrDefault(CompendiumReferencePlace.Loot),
            objects.GetValueOrDefault(CompendiumReferencePlace.Encounter),
            objects.GetValueOrDefault(CompendiumReferencePlace.MarkdownLink),
            contents);
    }
}
