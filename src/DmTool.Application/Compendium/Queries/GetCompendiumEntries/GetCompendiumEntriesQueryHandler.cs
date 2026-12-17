using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Compendium.Queries.GetCompendiumEntries;

[AllowWithoutResourceAuthorization("The compendium is no user data; which text is shown is decided by the unlocked sources.")]
public sealed class GetCompendiumEntriesQueryHandler(ICompendiumRepository compendium, ICompendiumSourceAccess sourceAccess)
    : IQueryHandler<GetCompendiumEntriesQuery, IReadOnlyList<CompendiumEntryResponse>>
{
    public async ValueTask<IReadOnlyList<CompendiumEntryResponse>> Handle(
        GetCompendiumEntriesQuery query, CancellationToken cancellationToken)
    {
        var ids = CompendiumEntryIds.Parse(query.Ids, GetCompendiumEntriesQuery.MaxIds);
        if (ids.Count == 0)
        {
            return [];
        }

        var found = (await compendium.FindByIdsAsync(ids, cancellationToken)).ToDictionary(entry => entry.Id);
        var access = await sourceAccess.GetAsync(cancellationToken);

        return
        [
            .. ids.Where(found.ContainsKey).Select(id => found[id].ToResponse(access, query.Locale)),
        ];
    }
}
