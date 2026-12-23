using DmTool.Domain.Compendium;

namespace DmTool.Infrastructure.Persistence.Compendium;

internal sealed record BookSectionDocument(
    string Id,
    string PackId,
    string SystemId,
    string Source,
    SourceKind Kind,
    int Position,
    Dictionary<string, string> ChapterTitle,
    Dictionary<string, string> Title,
    Dictionary<string, string> Text,
    int? Page,
    List<BookSectionImageDocument> Images,
    string OriginalLanguage,
    List<string> Untranslated,
    Dictionary<string, string> SearchTexts,
    string ContentHash,
    int SchemaVersion,
    List<BookSectionLayerDocument>? Layers = null)
{
    public const string CollectionName = "bookSections";

    private const int CurrentSchemaVersion = 1;

    public static BookSectionDocument Of(BookSectionId id, IReadOnlyList<BookSectionLayerDocument> layers)
    {
        var first = layers[0];
        return new BookSectionDocument(
            id.Value,
            first.PackId,
            id.BookId.SystemId.Value,
            id.BookId.Source,
            first.Kind,
            first.Position,
            first.ChapterTitle,
            first.Title,
            first.Text,
            first.Page,
            first.Images,
            first.OriginalLanguage,
            first.Untranslated,
            first.SearchTexts,
            first.ContentHash,
            CurrentSchemaVersion,
            [.. layers]);
    }

    public IReadOnlyList<BookSectionLayerDocument> ReadLayers() =>
        Layers
        ??
        [
            new BookSectionLayerDocument(
                PackId,
                Kind,
                Position,
                ChapterTitle,
                Title,
                Text,
                Page,
                Images,
                OriginalLanguage,
                Untranslated,
                SearchTexts,
                ContentHash),
        ];

    public BookSectionDocument WithLayer(BookSectionLayerDocument layer)
    {
        var layers = ReadLayers();
        return Of(
            BookSectionId.From(Id),
            layers.Any(existing => existing.PackId == layer.PackId)
                ? [.. layers.Select(existing => existing.PackId == layer.PackId ? layer : existing)]
                : [.. layers, layer]);
    }

    public BookSectionDocument? WithoutLayerOf(string packId)
    {
        BookSectionLayerDocument[] layers = [.. ReadLayers().Where(layer => layer.PackId != packId)];
        return layers.Length == 0 ? null : Of(BookSectionId.From(Id), layers);
    }
}
