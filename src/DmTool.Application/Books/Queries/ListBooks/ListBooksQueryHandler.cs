using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using Mediator;

namespace DmTool.Application.Books.Queries.ListBooks;

public sealed class ListBooksQueryHandler(
    BookCatalog catalog,
    IContentPackRepository packs,
    IBookLicenseRepository licenses,
    IUserRepository users,
    IAuthorizationPolicy policy)
    : IQueryHandler<ListBooksQuery, IReadOnlyList<BookResponse>>
{
    private const int ShownOwners = 3;

    public async ValueTask<IReadOnlyList<BookResponse>> Handle(ListBooksQuery query, CancellationToken cancellationToken)
    {
        policy.EnsureAdministrator();

        var books = query.IncludeOpen
            ? await catalog.ListWithOpenSourcesAsync(cancellationToken)
            : await catalog.ListAsync(cancellationToken);
        var counts = await packs.CountEntriesBySourceAsync(cancellationToken);
        var owners = (await licenses.ListByBooksAsync([.. books.Select(book => book.Id)], cancellationToken))
            .ToLookup(license => license.BookId, license => license.UserId);
        var names = (await users.FindByIdsAsync(
                [.. owners.SelectMany(book => book).Distinct()], cancellationToken))
            .ToDictionary(user => user.Id, user => user.DisplayName ?? user.Email);

        return [.. books.Select(book => ToResponse(book, counts, [.. owners[book.Id]], names, query.Locale))];
    }

    private static BookResponse ToResponse(
        CatalogBook book,
        IReadOnlyDictionary<BookId, int> counts,
        IReadOnlyCollection<UserId> owners,
        IReadOnlyDictionary<UserId, string?> names,
        string locale) =>
        new(
            book.Id.Value,
            book.Id.SystemId.Value,
            RuleSystemCatalog.Find(book.Id.SystemId)?.Name ?? book.Id.SystemId.Value,
            book.NameIn(locale),
            book.Kind == SourceKind.Book,
            book.Version,
            counts.GetValueOrDefault(book.Id),
            owners.Count,
            [
                .. owners.Select(owner => names.GetValueOrDefault(owner))
                    .OfType<string>()
                    .Order(StringComparer.CurrentCultureIgnoreCase)
                    .Take(ShownOwners),
            ]);
}
