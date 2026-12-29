using System.Linq.Expressions;
using System.Runtime.CompilerServices;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Compendium;
using DmTool.Domain.Images;
using DmTool.Domain.RuleSystems;
using MongoDB.Driver;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Compendium;

internal sealed class MongoBookContentRepository(IMongoDatabase database) : IBookContentRepository
{
    private const int WriteBatchSize = 50;

    private static readonly Expression<Func<BookSectionDocument, BookSectionOutlineDocument>> ToOutline = section =>
        new BookSectionOutlineDocument(
            section.Id,
            section.PackId,
            section.Kind,
            section.Position,
            section.ChapterTitle,
            section.Title,
            section.Page,
            section.Images,
            section.OriginalLanguage,
            section.Layers!.Select(layer => new BookSectionOutlineLayerDocument(
                layer.PackId,
                layer.Kind,
                layer.Position,
                layer.ChapterTitle,
                layer.Title,
                layer.Page,
                layer.Images,
                layer.OriginalLanguage,
                layer.RetiredAt)));

    private readonly IMongoCollection<BookSectionDocument> _sections =
        database.GetCollection<BookSectionDocument>(BookSectionDocument.CollectionName);

    private readonly IMongoCollection<ContentPackDocument> _packs =
        database.GetCollection<ContentPackDocument>(ContentPackDocument.CollectionName);

    public async Task<IReadOnlyList<BookSectionOutline>> ListOutlineAsync(
        RuleSystemId systemId, SourceAccess access, CancellationToken cancellationToken)
    {
        var documents = await _sections.Find(OpenIn(systemId, access)).Project(ToOutline).ToListAsync(cancellationToken);
        var layers = documents
            .SelectMany(document => document.ReadLayers()
                .Where(layer => layer.RetiredAt is null)
                .Select(layer => (layer.PackId, Section: layer.ToOutline(document.Id))))
            .ToArray();
        var shown = await ChooseAsync(
            layers.Select(layer => (layer.Section.Id.BookId, layer.PackId, layer.Section.Kind)), access, cancellationToken);

        return
        [
            .. layers
                .Where(layer => layer.Section.IsOpen(access) && shown[layer.Section.Id.BookId].Value == layer.PackId)
                .Select(layer => layer.Section)
                .OrderBy(section => section.Id.BookId.Source, StringComparer.Ordinal)
                .ThenBy(section => section.Position),
        ];
    }

    public async Task<BookSection?> FindAsync(BookSectionId id, SourceAccess access, CancellationToken cancellationToken)
    {
        var value = id.Value;
        var document = await _sections.Find(section => section.Id == value).FirstOrDefaultAsync(cancellationToken);
        if (document is null)
        {
            return null;
        }

        var shown = await ShownAsync(id.BookId.SystemId, id.BookId, access, cancellationToken);
        return shown.TryGetValue(id.BookId, out var pack)
            && document.LiveLayerOf(pack.Value)?.ToSection(document.Id) is { } section
            && section.IsOpen(access)
                ? section
                : null;
    }

    public async Task<BookContentPage> SearchAsync(BookContentSearch search, CancellationToken cancellationToken)
    {
        var shown = await ShownAsync(search.SystemId, search.BookId, search.Access, cancellationToken);
        if (shown.Count == 0)
        {
            return new BookContentPage([], 0);
        }

        var language = SearchableText.Language(search.Locale);
        var text = SearchableText.Normalize(BookPlainText.Collapse(search.Text));
        var hits = await _sections
            .Find(Builders<BookSectionDocument>.Filter.Or(
                shown.Select(book => Matching(book.Key, book.Value, search.Access, language, text))))
            .Project(section => new
            {
                section.Id,
                section.Source,
                section.Position,
                Layers = section.Layers!.Select(layer => new { layer.PackId, layer.Position }),
            })
            .ToListAsync(cancellationToken);

        var page = hits
            .Select(hit =>
            {
                var pack = shown[BookSectionId.From(hit.Id).BookId].Value;
                return (hit.Id, hit.Source, PackId: pack,
                    Position: hit.Layers?.First(layer => layer.PackId == pack).Position ?? hit.Position);
            })
            .OrderBy(hit => hit.Source, StringComparer.Ordinal)
            .ThenBy(hit => hit.Position)
            .Skip(search.Skip)
            .Take(search.Take)
            .ToArray();
        var ids = page.Select(hit => hit.Id).ToArray();
        var documents = (await _sections.Find(section => ids.Contains(section.Id)).ToListAsync(cancellationToken))
            .ToDictionary(document => document.Id, StringComparer.Ordinal);

        return new BookContentPage(
            [
                .. page
                    .Select(hit => documents.GetValueOrDefault(hit.Id)?.LiveLayerOf(hit.PackId)?.ToSection(hit.Id))
                    .OfType<BookSection>(),
            ],
            hits.Count);
    }

    public async Task<IReadOnlyList<BookSectionOutline>> ListByImageAsync(ImageId imageId, CancellationToken cancellationToken)
    {
        var image = imageId.Value;
        var documents = await _sections.Find(section =>
                section.Layers!.Any(layer => layer.Images.Any(candidate => candidate.ImageId == image))
                || (section.Layers == null && section.Images.Any(candidate => candidate.ImageId == image)))
            .Project(ToOutline)
            .ToListAsync(cancellationToken);
        return
        [
            .. documents.SelectMany(document => document.ReadLayers()
                .Where(layer => layer.RetiredAt is null && layer.Images.Any(candidate => candidate.ImageId == image))
                .Select(layer => layer.ToOutline(document.Id))),
        ];
    }

    public async Task<IReadOnlySet<BookId>> ListWithTextAsync(CancellationToken cancellationToken)
    {
        var books = await _sections.Aggregate()
            .Match(Builders<BookSectionDocument>.Filter.Where(section =>
                section.Layers == null || section.Layers!.Any(layer => layer.RetiredAt == null)))
            .Group(section => new { section.SystemId, section.Source }, group => new { group.Key })
            .ToListAsync(cancellationToken);
        return books.Select(book => BookId.Of(RuleSystemId.From(book.Key.SystemId), book.Key.Source)).ToHashSet();
    }

    public async Task<IReadOnlyList<BookSectionVersion>> ListVersionsAsync(ContentPackId packId, CancellationToken cancellationToken)
    {
        var pack = packId.Value;
        var documents = await _sections.Find(HasLayerOf(pack))
            .Project(section => new
            {
                section.Id,
                section.ContentHash,
                Layers = section.Layers!.Select(layer => new { layer.PackId, layer.ContentHash, layer.RetiredAt }),
            })
            .ToListAsync(cancellationToken);
        return
        [
            .. documents.Select(document =>
            {
                var layer = document.Layers?.First(candidate => candidate.PackId == pack);
                return new BookSectionVersion(
                    BookSectionId.From(document.Id), layer?.ContentHash ?? document.ContentHash, layer?.RetiredAt is not null);
            }),
        ];
    }

    public async Task<IReadOnlyList<BookSectionId>> ListDependingOnAsync(
        ContentPackId packId, CancellationToken cancellationToken)
    {
        var pack = packId.Value;
        var documents = await _sections.Find(HasLayerOf(pack))
            .Project(section => new
            {
                section.Id,
                Layers = section.Layers!.Select(layer => new { layer.PackId, layer.RetiredAt }),
            })
            .ToListAsync(cancellationToken);
        return
        [
            .. documents
                .Where(document => document.Layers?.All(layer => layer.PackId == pack || layer.RetiredAt is not null) ?? true)
                .Select(document => BookSectionId.From(document.Id)),
        ];
    }

    public async Task SetRetiredAsync(ContentPackId packId, Instant? retiredAt, CancellationToken cancellationToken)
    {
        var pack = packId.Value;
        var ids = await _sections.Find(HasLayerOf(pack)).Project(section => section.Id).ToListAsync(cancellationToken);
        foreach (var batch in ids.Chunk(WriteBatchSize))
        {
            var writes = (await _sections.Find(section => batch.Contains(section.Id)).ToListAsync(cancellationToken))
                .Select(document => document.WithRetired(pack, retiredAt))
                .OfType<BookSectionDocument>()
                .Select(Replace)
                .ToArray();
            if (writes.Length > 0)
            {
                await _sections.BulkWriteAsync(writes, new BulkWriteOptions { IsOrdered = false }, cancellationToken);
            }
        }
    }

    public async Task SaveAsync(IReadOnlyCollection<BookSection> sections, CancellationToken cancellationToken)
    {
        foreach (var batch in sections.Chunk(WriteBatchSize))
        {
            var stored = (await LoadAsync([.. batch.Select(section => section.Id)], cancellationToken))
                .ToDictionary(document => document.Id, StringComparer.Ordinal);
            foreach (var section in batch)
            {
                var layer = BookSectionLayerDocument.From(section);
                stored[section.Id.Value] = stored.TryGetValue(section.Id.Value, out var document)
                    ? document.WithLayer(layer)
                    : BookSectionDocument.Of(section.Id, [layer]);
            }

            await _sections.BulkWriteAsync(
                stored.Values.Select(Replace), new BulkWriteOptions { IsOrdered = false }, cancellationToken);
        }
    }

    public async Task DeleteAsync(
        ContentPackId packId, IReadOnlyCollection<BookSectionId> ids, CancellationToken cancellationToken)
    {
        foreach (var batch in ids.Chunk(WriteBatchSize))
        {
            var writes = (await LoadAsync(batch, cancellationToken))
                .Select(document => document.WithoutLayerOf(packId.Value) is { } remaining
                    ? Replace(remaining)
                    : (WriteModel<BookSectionDocument>)new DeleteOneModel<BookSectionDocument>(
                        Builders<BookSectionDocument>.Filter.Where(section => section.Id == document.Id)))
                .ToArray();
            if (writes.Length > 0)
            {
                await _sections.BulkWriteAsync(writes, new BulkWriteOptions { IsOrdered = false }, cancellationToken);
            }
        }
    }

    public async IAsyncEnumerable<BookSection> ReadLiveAsync(
        RuleSystemId systemId, [EnumeratorCancellation] CancellationToken cancellationToken)
    {
        var system = systemId.Value;
        using var cursor = await _sections.Find(section => section.SystemId == system).ToCursorAsync(cancellationToken);
        while (await cursor.MoveNextAsync(cancellationToken))
        {
            foreach (var document in cursor.Current)
            {
                foreach (var layer in document.ReadLayers().Where(layer => layer.RetiredAt is null))
                {
                    yield return layer.ToSection(document.Id);
                }
            }
        }
    }

    public async Task<IReadOnlyList<RetiredBookSection>> ListRetiredAsync(
        ContentPackId packId, CancellationToken cancellationToken)
    {
        var pack = packId.Value;
        var documents = await _sections.Find(HasLayerOf(pack)).ToListAsync(cancellationToken);
        return
        [
            .. documents.SelectMany(document => document.ReadLayers()
                .Where(layer => layer.PackId == pack)
                .Select(layer => (layer.RetiredAt, Section: layer.ToSection(document.Id))))
                .Where(layer => layer.RetiredAt is not null)
                .Select(layer => new RetiredBookSection(layer.Section, layer.RetiredAt!.Value)),
        ];
    }

    public async Task RestoreMissingAsync(
        IReadOnlyCollection<RetiredBookSection> sections, CancellationToken cancellationToken)
    {
        foreach (var batch in sections.Chunk(WriteBatchSize))
        {
            var stored = (await LoadAsync([.. batch.Select(item => item.Section.Id).Distinct()], cancellationToken))
                .ToDictionary(document => document.Id, StringComparer.Ordinal);
            var restored = new Dictionary<string, BookSectionDocument>(StringComparer.Ordinal);
            foreach (var (section, retiredAt) in batch)
            {
                var layer = BookSectionLayerDocument.From(section) with { RetiredAt = retiredAt };
                var current = restored.GetValueOrDefault(section.Id.Value) ?? stored.GetValueOrDefault(section.Id.Value);
                if (current is null || current.ReadLayers().All(existing => existing.PackId != layer.PackId))
                {
                    restored[section.Id.Value] = current?.WithLayer(layer) ?? BookSectionDocument.Of(section.Id, [layer]);
                }
            }

            if (restored.Count > 0)
            {
                await _sections.BulkWriteAsync(
                    restored.Values.Select(Replace), new BulkWriteOptions { IsOrdered = false }, cancellationToken);
            }
        }
    }

    private static FilterDefinition<BookSectionDocument> HasLayerOf(string pack) =>
        Builders<BookSectionDocument>.Filter.Where(section =>
            section.Layers!.Any(layer => layer.PackId == pack)
            || (section.Layers == null && section.PackId == pack));

    private static WriteModel<BookSectionDocument> Replace(BookSectionDocument document) =>
        new ReplaceOneModel<BookSectionDocument>(
            Builders<BookSectionDocument>.Filter.Where(section => section.Id == document.Id), document)
        {
            IsUpsert = true,
        };

    private static FilterDefinition<BookSectionDocument> Matching(
        BookId book, ContentPackId packId, SourceAccess access, string language, string text)
    {
        var system = book.SystemId.Value;
        var source = book.Source;
        var pack = packId.Value;
        var kinds = Enum.GetValues<SourceKind>().Where(kind => access.IsUnlocked(book, kind)).ToArray();
        return Builders<BookSectionDocument>.Filter.Where(section =>
            section.SystemId == system
            && section.Source == source
            && (section.Layers!.Any(layer =>
                    layer.PackId == pack
                    && layer.RetiredAt == null
                    && kinds.Contains(layer.Kind)
                    && (layer.SearchTexts[language].Contains(text)
                        || (layer.SearchTexts[language] == null && layer.SearchTexts[LocalizedText.Fallback].Contains(text))))
                || (section.Layers == null
                    && section.PackId == pack
                    && kinds.Contains(section.Kind)
                    && (section.SearchTexts[language].Contains(text)
                        || (section.SearchTexts[language] == null && section.SearchTexts[LocalizedText.Fallback].Contains(text))))));
    }

    private static FilterDefinition<BookSectionDocument> OpenIn(RuleSystemId systemId, SourceAccess access)
    {
        var system = systemId.Value;
        var books = access.OpenSourcesOf(systemId).ToArray();
        return Builders<BookSectionDocument>.Filter.Where(section =>
            section.SystemId == system
            && (books.Contains(section.Source)
                || section.Layers!.Any(layer => layer.Kind == SourceKind.Srd && layer.RetiredAt == null)
                || (section.Layers == null && section.Kind == SourceKind.Srd)));
    }

    private async Task<IReadOnlyDictionary<BookId, ContentPackId>> ShownAsync(
        RuleSystemId systemId, BookId? bookId, SourceAccess access, CancellationToken cancellationToken)
    {
        var filter = OpenIn(systemId, access);
        if (bookId is { } book)
        {
            var source = book.Source;
            filter &= Builders<BookSectionDocument>.Filter.Where(section => section.Source == source);
        }

        var sections = await _sections.Find(filter)
            .Project(section => new
            {
                section.Source,
                section.PackId,
                section.Kind,
                Layers = section.Layers!.Select(layer => new { layer.PackId, layer.Kind, layer.RetiredAt }),
            })
            .ToListAsync(cancellationToken);
        var candidates = sections.SelectMany(section =>
            (section.Layers ?? [new { section.PackId, section.Kind, RetiredAt = (Instant?)null }])
                .Where(layer => layer.RetiredAt is null)
                .Select(layer => (BookId.Of(systemId, section.Source), layer.PackId, layer.Kind)));

        return await ChooseAsync(candidates, access, cancellationToken);
    }

    private async Task<IReadOnlyDictionary<BookId, ContentPackId>> ChooseAsync(
        IEnumerable<(BookId BookId, string PackId, SourceKind Kind)> layers,
        SourceAccess access,
        CancellationToken cancellationToken)
    {
        var candidates = layers.Distinct().ToArray();
        var ids = candidates.Select(candidate => candidate.PackId).Distinct(StringComparer.Ordinal).ToArray();
        var installed = (await _packs.Find(pack => ids.Contains(pack.Id)).ToListAsync(cancellationToken))
            .ToDictionary(document => document.Id, document => document.ToPack(), StringComparer.Ordinal);

        return PackBook.Shown(
            candidates.Select(candidate => PackBook.Of(
                candidate.BookId,
                ContentPackId.From(candidate.PackId),
                candidate.Kind,
                installed.GetValueOrDefault(candidate.PackId))),
            access);
    }

    private async Task<List<BookSectionDocument>> LoadAsync(
        IReadOnlyCollection<BookSectionId> ids, CancellationToken cancellationToken)
    {
        var values = ids.Select(id => id.Value).ToArray();
        return await _sections.Find(section => values.Contains(section.Id)).ToListAsync(cancellationToken);
    }
}
