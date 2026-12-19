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

    internal async Task EnsureKnownAsync(BookId id, CancellationToken cancellationToken)
    {
        if ((await ListAsync(cancellationToken)).All(book => book.Id != id))
        {
            throw new ReferenceNotFoundException($"The book '{id}' is in no content pack.");
        }
    }

    internal static BookId Parse(string value) =>
        BookId.TryFrom(value, out var id) ? id : throw new InvalidInputException($"'{value}' is not a book id.");

    private async Task<IReadOnlyList<CatalogBook>> ListAsync(
        Func<ContentSource, bool> isListed, CancellationToken cancellationToken) =>
    [
        .. (await packs.ListAsync(cancellationToken))
            .OrderBy(pack => pack.Id.Value, StringComparer.Ordinal)
            .SelectMany(pack => pack.Sources
                .Where(isListed)
                .Select(source => new CatalogBook(
                    BookId.Of(pack.SystemId, source.Id), source.Kind, source.Name, pack.OriginalLanguage, pack.Version)))
            .DistinctBy(book => book.Id),
    ];
}
