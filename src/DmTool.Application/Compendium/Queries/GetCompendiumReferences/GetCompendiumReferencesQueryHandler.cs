using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Compendium;
using Mediator;

namespace DmTool.Application.Compendium.Queries.GetCompendiumReferences;

public sealed class GetCompendiumReferencesQueryHandler(
    ICompendiumRepository compendium,
    IContentPackRepository packs,
    ICompendiumSourceAccess sourceAccess,
    EntryReferenceScanner scanner,
    ReferencingObjectDescriber describer,
    IAuthorizationPolicy policy)
    : IQueryHandler<GetCompendiumReferencesQuery, CompendiumReferencesResponse?>
{
    public async ValueTask<CompendiumReferencesResponse?> Handle(
        GetCompendiumReferencesQuery query, CancellationToken cancellationToken)
    {
        policy.EnsureAdministrator();

        var access = await sourceAccess.GetAsync(campaignId: null, SourceScope.Reader, cancellationToken);
        var removed = RemovedContent.Of(
            await compendium.ListWithRemovedLayersAsync(cancellationToken),
            await packs.ListAsync(cancellationToken),
            access,
            query.Locale);
        var subjects = (query.EntryId, query.PackId) switch
        {
            (not null, null) => removed.Entries,
            (not null, not null) => removed.Layers,
            _ => removed.Packs,
        };
        if (subjects.FirstOrDefault(subject => subject.EntryId == query.EntryId && subject.PackId == query.PackId) is not { } found)
        {
            return null;
        }

        var hits = await scanner.ScanAsync(found.EntryNames.Keys.ToHashSet(StringComparer.Ordinal), cancellationToken)
            .ToArrayAsync(cancellationToken);
        return new CompendiumReferencesResponse(
            found.Name,
            found.EntryId,
            found.PackId,
            found.RemovedAt,
            await describer.DescribeAsync(hits, found.EntryNames, policy, cancellationToken));
    }
}
