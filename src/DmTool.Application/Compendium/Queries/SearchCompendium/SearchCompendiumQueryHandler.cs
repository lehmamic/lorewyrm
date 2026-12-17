using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain;
using DmTool.Domain.RuleSystems;
using Mediator;

namespace DmTool.Application.Compendium.Queries.SearchCompendium;

[AllowWithoutResourceAuthorization("The compendium is no user data; which text is shown is decided by the unlocked sources.")]
public sealed class SearchCompendiumQueryHandler(ICompendiumRepository compendium, ICompendiumSourceAccess sourceAccess)
    : IQueryHandler<SearchCompendiumQuery, CompendiumPageResponse>
{
    public async ValueTask<CompendiumPageResponse> Handle(SearchCompendiumQuery query, CancellationToken cancellationToken)
    {
        if (!RuleSystemId.TryFrom(query.SystemId, out var systemId))
        {
            throw new DomainException($"'{query.SystemId}' is not a rule system id.");
        }

        var limit = Math.Clamp(query.Limit, 1, SearchCompendiumQuery.MaxLimit);
        var offset = Math.Max(query.Offset, 0);
        var text = string.IsNullOrWhiteSpace(query.Text) ? null : query.Text.Trim();

        var page = await compendium.SearchAsync(
            new CompendiumSearch(systemId, query.Types ?? [], text, offset, limit), cancellationToken);
        var access = await sourceAccess.GetAsync(cancellationToken);

        return new CompendiumPageResponse(
            [.. page.Entries.Select(entry => entry.ToResponse(access, query.Locale))],
            page.TotalCount,
            offset,
            offset + page.Entries.Count < page.TotalCount);
    }
}
