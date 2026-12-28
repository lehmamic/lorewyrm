using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Compendium.Queries.ListContentPacks;

public sealed class ListContentPacksQueryHandler(
    IContentPackRepository packs, ContentPackRetirements retirements, IAuthorizationPolicy policy)
    : IQueryHandler<ListContentPacksQuery, IReadOnlyList<ContentPackResponse>>
{
    public async ValueTask<IReadOnlyList<ContentPackResponse>> Handle(
        ListContentPacksQuery query, CancellationToken cancellationToken)
    {
        policy.EnsureAdministrator();

        return await retirements.DescribeAsync(
            [.. (await packs.ListAsync(cancellationToken)).OrderBy(pack => pack.Id.Value, StringComparer.Ordinal)],
            query.Locale,
            cancellationToken);
    }
}
