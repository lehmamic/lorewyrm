using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain;
using DmTool.Domain.RuleSystems;
using Mediator;

namespace DmTool.Application.Compendium.Queries.SearchCompendium;

[AllowWithoutResourceAuthorization("The compendium is no user data; ICompendiumSourceAccess checks the campaign and decides which books are open.")]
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

        var access = await sourceAccess.GetAsync(query.CampaignId, cancellationToken);
        var page = await compendium.SearchAsync(
            new CompendiumSearch(systemId, access, query.Types ?? [], text, offset, limit), cancellationToken);

        return new CompendiumPageResponse(
            [.. page.Entries.Select(entry => entry.ToResponse(access, query.Locale))],
            page.TotalCount,
            offset,
            offset + page.Entries.Count < page.TotalCount);
    }
}
