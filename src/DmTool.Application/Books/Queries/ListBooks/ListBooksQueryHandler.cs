using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.RuleSystems;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.Users;
using Mediator;

namespace DmTool.Application.Books.Queries.ListBooks;

public sealed class ListBooksQueryHandler(
    BookCatalog catalog,
    IContentPackRepository packs,
    IBookContentRepository content,
    ICompendiumSourceAccess sourceAccess,
    IBookLicenseRepository licenses,
    IUserRepository users,
    RuleSystemDirectory ruleSystems,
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
        var systems = await ruleSystems.LoadAsync(cancellationToken);
        var withText = query.IncludeText ? await content.ListWithTextAsync(cancellationToken) : new HashSet<BookId>();
        var access = await sourceAccess.GetAsync(campaignId: null, SourceScope.Reader, cancellationToken);

        return
        [
            .. books.Select(book => ToResponse(
                book,
                counts,
                [.. owners[book.Id]],
                names,
                systems,
                withText.Contains(book.Id) && access.IsUnlocked(book.Id, book.Kind),
                query.Locale)),
        ];
    }

    private static BookResponse ToResponse(
        CatalogBook book,
        IReadOnlyDictionary<BookId, int> counts,
        IReadOnlyCollection<UserId> owners,
        IReadOnlyDictionary<UserId, string?> names,
        InstalledRuleSystems systems,
        bool hasText,
        string locale) =>
        new(
            book.Id.Value,
            book.Id.SystemId.Value,
            systems.NameIn(book.Id.SystemId, locale),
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
            ],
            book.Cover?.Value,
            hasText);
}
