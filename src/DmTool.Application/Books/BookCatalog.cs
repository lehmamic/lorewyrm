using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain;
using DmTool.Domain.Compendium;

namespace DmTool.Application.Books;

public sealed class BookCatalog(IContentPackRepository packs)
{
    internal async Task<IReadOnlyList<CatalogBook>> ListAsync(CancellationToken cancellationToken) =>
    [
        .. (await packs.ListAsync(cancellationToken))
            .OrderBy(pack => pack.Id.Value, StringComparer.Ordinal)
            .SelectMany(pack => pack.Sources
                .Where(source => source.Kind == SourceKind.Book)
                .Select(source => new CatalogBook(BookId.Of(pack.SystemId, source.Id), source.Name, pack.OriginalLanguage)))
            .DistinctBy(book => book.Id),
    ];

    internal async Task EnsureKnownAsync(BookId id, CancellationToken cancellationToken)
    {
        if ((await ListAsync(cancellationToken)).All(book => book.Id != id))
        {
            throw new DomainException($"The book '{id}' is in no content pack.");
        }
    }

    internal static BookId Parse(string value) =>
        BookId.TryFrom(value, out var id) ? id : throw new DomainException($"'{value}' is not a book id.");
}
