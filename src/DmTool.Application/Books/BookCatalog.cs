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

    internal async Task<IReadOnlyList<CatalogBook>> ListIncludingRetiredAsync(CancellationToken cancellationToken)
    {
        var installed = await packs.ListAsync(cancellationToken);
        return
        [
            .. BooksOf(installed.Where(pack => !pack.IsRetired))
                .Concat(BooksOf(installed.Where(pack => pack.IsRetired)))
                .DistinctBy(book => book.Id),
        ];
    }

    internal async Task<IReadOnlySet<BookId>> ListOnlyInRetiredPacksAsync(CancellationToken cancellationToken)
    {
        var installed = await packs.ListAsync(cancellationToken);
        var hidden = SourcesOf(installed.Where(pack => pack.IsRetired)).ToHashSet();
        hidden.ExceptWith(SourcesOf(installed.Where(pack => !pack.IsRetired)));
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

    internal static IReadOnlyList<CatalogBook> BooksOf(IEnumerable<ContentPack> installed) =>
        List(installed, source => source.Kind == SourceKind.Book);

    private static IEnumerable<BookId> SourcesOf(IEnumerable<ContentPack> installed) =>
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
                    Source: source,
                    Pack: pack)))
            .GroupBy(source => source.Book.BookId)
            .Select(sources => sources.OrderBy(source => source.Book, PackBook.Precedence).ToArray())
            .Select(sources => new CatalogBook(
                new DatedBook(sources[0].Book, sources.Select(source => source.Source.Published).FirstOrDefault(date => date is not null)),
                sources[0].Source.Name,
                sources[0].Pack.OriginalLanguage,
                sources[0].Pack.Version)),
    ];
}
