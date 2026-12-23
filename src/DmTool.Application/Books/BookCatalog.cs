using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Exceptions;
using DmTool.Domain.Compendium;

namespace DmTool.Application.Books;

public sealed class BookCatalog(IContentPackRepository packs)
{
    internal async Task<IReadOnlyList<CatalogBook>> ListAsync(CancellationToken cancellationToken) =>
        List(await ListActiveAsync(cancellationToken), source => source.Kind == SourceKind.Book);

    internal async Task<IReadOnlyList<CatalogBook>> ListWithOpenSourcesAsync(CancellationToken cancellationToken) =>
        List(await ListActiveAsync(cancellationToken), _ => true);

    internal async Task<IReadOnlyList<CatalogBook>> ListIncludingRetiredAsync(CancellationToken cancellationToken) =>
        List(await packs.ListAsync(cancellationToken), source => source.Kind == SourceKind.Book);

    internal async Task<IReadOnlySet<BookId>> ListOnlyInRetiredPacksAsync(CancellationToken cancellationToken)
    {
        var installed = await packs.ListAsync(cancellationToken);
        var hidden = BooksOf(installed.Where(pack => pack.IsRetired)).ToHashSet();
        hidden.ExceptWith(BooksOf(installed.Where(pack => !pack.IsRetired)));
        return hidden;
    }

    internal async Task EnsureKnownAsync(BookId id, CancellationToken cancellationToken)
    {
        if ((await ListAsync(cancellationToken)).All(book => book.Id != id))
        {
            throw new ReferenceNotFoundException($"The book '{id}' is in no content pack.");
        }
    }

    internal static BookId Parse(string value) =>
        BookId.TryFrom(value, out var id) ? id : throw new InvalidInputException($"'{value}' is not a book id.");

    private static IEnumerable<BookId> BooksOf(IEnumerable<ContentPack> installed) =>
        installed.SelectMany(pack => pack.Sources.Select(source => BookId.Of(pack.SystemId, source.Id)));

    private async Task<IEnumerable<ContentPack>> ListActiveAsync(CancellationToken cancellationToken) =>
        (await packs.ListAsync(cancellationToken)).Where(pack => !pack.IsRetired);

    private static IReadOnlyList<CatalogBook> List(IEnumerable<ContentPack> installed, Func<ContentSource, bool> isListed) =>
    [
        .. installed
            .OrderBy(pack => pack.Id.Value, StringComparer.Ordinal)
            .SelectMany(pack => pack.Sources
                .Where(isListed)
                .Select(source => (
                    Book: PackBook.Of(BookId.Of(pack.SystemId, source.Id), pack.Id, source.Kind, pack),
                    source.Name,
                    Pack: pack)))
            .GroupBy(source => source.Book.BookId)
            .Select(sources => sources.MinBy(source => source.Book, PackBook.Precedence))
            .Select(source => new CatalogBook(
                source.Book.BookId, source.Book.Kind, source.Name, source.Pack.OriginalLanguage, source.Pack.Version)),
    ];
}
