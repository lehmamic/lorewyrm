using DmTool.Application.Authorization;
using DmTool.Application.Books;
using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;
using Mediator;

namespace DmTool.Application.Compendium.Queries.ListSourceCredits;

[AllowWithoutResourceAuthorization("Answers only for open sources, whose name and license everyone may see.")]
public sealed class ListSourceCreditsQueryHandler(BookCatalog catalog)
    : IQueryHandler<ListSourceCreditsQuery, IReadOnlyList<SourceCreditResponse>>
{
    public async ValueTask<IReadOnlyList<SourceCreditResponse>> Handle(
        ListSourceCreditsQuery query, CancellationToken cancellationToken)
    {
        var sources = await catalog.ListByPackAsync(cancellationToken);

        return
        [
            .. query.Keys
                .Select(key => (Key: key, Source: sources.GetValueOrDefault(
                    (BookId.Of(RuleSystemId.From(key.SystemId), key.Source), ContentPackId.From(key.PackId)))))
                .Where(found => found.Source is { Kind: SourceKind.Srd })
                .Select(found => new SourceCreditResponse(
                    found.Key, found.Source!.NameIn(query.Locale), found.Source.License, found.Source.Attribution)),
        ];
    }
}
