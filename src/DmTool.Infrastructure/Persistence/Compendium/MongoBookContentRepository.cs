using System.Linq.Expressions;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Compendium;
using DmTool.Domain.Images;
using DmTool.Domain.RuleSystems;
using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Compendium;

internal sealed class MongoBookContentRepository(IMongoDatabase database) : IBookContentRepository
{
    private const int WriteBatchSize = 50;

    private static readonly Expression<Func<BookSectionDocument, BookSectionOutlineDocument>> ToOutline = section =>
        new BookSectionOutlineDocument(
            section.Id,
            section.Kind,
            section.Position,
            section.ChapterTitle,
            section.Title,
            section.Page,
            section.OriginalLanguage);

    private readonly IMongoCollection<BookSectionDocument> _sections =
        database.GetCollection<BookSectionDocument>(BookSectionDocument.CollectionName);

    public async Task<IReadOnlyList<BookSectionOutline>> ListOutlineAsync(
        RuleSystemId systemId, SourceAccess access, CancellationToken cancellationToken)
    {
        var documents = await InReadingOrder(_sections.Find(OpenIn(systemId, access)))
            .Project(ToOutline)
            .ToListAsync(cancellationToken);
        return [.. documents.Select(document => document.ToOutline())];
    }

    public async Task<BookSection?> FindAsync(BookSectionId id, CancellationToken cancellationToken)
    {
        var value = id.Value;
        var document = await _sections.Find(section => section.Id == value).FirstOrDefaultAsync(cancellationToken);
        return document?.ToSection();
    }

    public async Task<BookContentPage> SearchAsync(BookContentSearch search, CancellationToken cancellationToken)
    {
        var filters = Builders<BookSectionDocument>.Filter;
        var language = SearchableText.Language(search.Locale);
        var text = SearchableText.Normalize(BookPlainText.Collapse(search.Text));
        var filter = OpenIn(search.SystemId, search.Access)
                     & (filters.Where(section => section.SearchTexts[language].Contains(text))
                        | (filters.Where(section => section.SearchTexts[language] == null)
                           & filters.Where(section => section.SearchTexts[LocalizedText.Fallback].Contains(text))));

        if (search.BookId is { } book)
        {
            var source = book.Source;
            filter &= filters.Where(section => section.Source == source);
        }

        var total = await _sections.CountDocumentsAsync(filter, cancellationToken: cancellationToken);
        var documents = await InReadingOrder(_sections.Find(filter))
            .Skip(search.Skip)
            .Limit(search.Take)
            .ToListAsync(cancellationToken);
        return new BookContentPage([.. documents.Select(document => document.ToSection())], (int)total);
    }

    public async Task<IReadOnlyList<BookSectionOutline>> ListByImageAsync(ImageId imageId, CancellationToken cancellationToken)
    {
        var image = imageId.Value;
        var documents = await _sections.Find(section => section.Images.Any(candidate => candidate.ImageId == image))
            .Project(ToOutline)
            .ToListAsync(cancellationToken);
        return [.. documents.Select(document => document.ToOutline())];
    }

    public async Task<IReadOnlyList<BookSectionVersion>> ListVersionsAsync(
        ContentPackId packId, IReadOnlyCollection<BookSectionId> ids, CancellationToken cancellationToken)
    {
        var pack = packId.Value;
        var values = ids.Select(id => id.Value).ToArray();
        var documents = await _sections.Find(section => section.PackId == pack || values.Contains(section.Id))
            .Project(section => new { section.Id, section.PackId, section.ContentHash })
            .ToListAsync(cancellationToken);
        return
        [
            .. documents.Select(document => new BookSectionVersion(
                BookSectionId.From(document.Id), ContentPackId.From(document.PackId), document.ContentHash)),
        ];
    }

    public async Task SaveAsync(IReadOnlyCollection<BookSection> sections, CancellationToken cancellationToken)
    {
        foreach (var batch in sections.Select(BookSectionDocument.From).Chunk(WriteBatchSize))
        {
            await _sections.BulkWriteAsync(
                batch.Select(document => new ReplaceOneModel<BookSectionDocument>(
                    Builders<BookSectionDocument>.Filter.Where(section => section.Id == document.Id), document)
                {
                    IsUpsert = true,
                }),
                new BulkWriteOptions { IsOrdered = false },
                cancellationToken);
        }
    }

    public async Task DeleteAsync(IReadOnlyCollection<BookSectionId> ids, CancellationToken cancellationToken)
    {
        if (ids.Count == 0)
        {
            return;
        }

        var values = ids.Select(id => id.Value).ToArray();
        await _sections.DeleteManyAsync(section => values.Contains(section.Id), cancellationToken);
    }

    private static IFindFluent<BookSectionDocument, BookSectionDocument> InReadingOrder(
        IFindFluent<BookSectionDocument, BookSectionDocument> sections) =>
        sections.SortBy(section => section.Source).ThenBy(section => section.Position);

    private static FilterDefinition<BookSectionDocument> OpenIn(RuleSystemId systemId, SourceAccess access)
    {
        var system = systemId.Value;
        var books = access.OpenSourcesOf(systemId).ToArray();
        return Builders<BookSectionDocument>.Filter.Where(section =>
            section.SystemId == system && (section.Kind == SourceKind.Srd || books.Contains(section.Source)));
    }
}
