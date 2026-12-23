using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.RuleSystems;
using Mediator;

namespace DmTool.Application.Compendium.Queries.ListContentPacks;

public sealed class ListContentPacksQueryHandler(
    IContentPackRepository packs, RuleSystemDirectory ruleSystems, IAuthorizationPolicy policy)
    : IQueryHandler<ListContentPacksQuery, IReadOnlyList<ContentPackResponse>>
{
    public async ValueTask<IReadOnlyList<ContentPackResponse>> Handle(
        ListContentPacksQuery query, CancellationToken cancellationToken)
    {
        policy.EnsureAdministrator();

        var systems = await ruleSystems.LoadAsync(cancellationToken);
        return
        [
            .. (await packs.ListAsync(cancellationToken))
                .OrderBy(pack => pack.Id.Value, StringComparer.Ordinal)
                .Select(pack => ContentPackResponse.From(pack, systems, query.Locale)),
        ];
    }
}
