using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Exceptions;
using DmTool.Domain.Compendium;

namespace DmTool.Application.Books;

public sealed class BookCatalog(IContentPackRepository packs)
{
    internal Task<IReadOnlyList<CatalogBook>> ListAsync(CancellationToken cancellationToken) =>
        ListAsync(source => source.Kind == SourceKind.Book, cancellationToken);

    internal Task<IReadOnlyList<CatalogBook>> ListWithOpenSourcesAsync(CancellationToken cancellationToken) =>
        ListAsync(_ => true, cancellationToken);

    internal async Task<IReadOnlyDictionary<(BookId BookId, ContentPackId PackId), CatalogBook>> ListByPackAsync(
        CancellationToken cancellationToken) =>
        (await packs.ListAsync(cancellationToken))
            .SelectMany(pack => pack.Sources.Select(source => (PackId: pack.Id, Book: ToBook(pack, source, source.Published))))
            .ToDictionary(source => (source.Book.Id, source.PackId), source => source.Book);

    internal async Task EnsureKnownAsync(BookId id, CancellationToken cancellationToken)
    {
        if ((await ListAsync(cancellationToken)).All(book => book.Id != id))
        {
            throw new ReferenceNotFoundException($"The book '{id}' is in no content pack.");
        }
    }

    internal static BookId Parse(string value) =>
        BookId.TryFrom(value, out var id) ? id : throw new InvalidInputException($"'{value}' is not a book id.");

    internal static IReadOnlyList<CatalogBook> BooksOf(IEnumerable<ContentPack> packs) =>
        ListFrom(packs, source => source.Kind == SourceKind.Book);

    private async Task<IReadOnlyList<CatalogBook>> ListAsync(
        Func<ContentSource, bool> isListed, CancellationToken cancellationToken) =>
        ListFrom(await packs.ListAsync(cancellationToken), isListed);

    private static IReadOnlyList<CatalogBook> ListFrom(IEnumerable<ContentPack> packs, Func<ContentSource, bool> isListed) =>
    [
        .. packs
            .OrderBy(pack => pack.Id.Value, StringComparer.Ordinal)
            .SelectMany(pack => pack.Sources
                .Where(isListed)
                .Select(source => (
                    Book: PackBookOf(pack, source),
                    Source: source,
                    Pack: pack)))
            .GroupBy(source => source.Book.BookId)
            .Select(sources => sources.OrderBy(source => source.Book, PackBook.Precedence).ToArray())
            .Select(sources => ToBook(
                sources[0].Pack,
                sources[0].Source,
                sources.Select(source => source.Source.Published).FirstOrDefault(date => date is not null))),
    ];

    private static CatalogBook ToBook(ContentPack pack, ContentSource source, PublicationDate? published) =>
        new(
            new DatedBook(PackBookOf(pack, source), published),
            source.Name,
            pack.OriginalLanguage,
            pack.Version,
            source.License,
            source.Attribution);

    private static PackBook PackBookOf(ContentPack pack, ContentSource source) =>
        PackBook.Of(BookId.Of(pack.SystemId, source.Id), pack.Id, source.Kind, pack);
}
