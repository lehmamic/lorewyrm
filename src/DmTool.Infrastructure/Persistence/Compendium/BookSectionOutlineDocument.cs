using DmTool.Domain.Compendium;

namespace DmTool.Infrastructure.Persistence.Compendium;

internal sealed record BookSectionOutlineDocument(
    string Id,
    string PackId,
    SourceKind Kind,
    int Position,
    Dictionary<string, string> ChapterTitle,
    Dictionary<string, string> Title,
    int? Page,
    List<BookSectionImageDocument> Images,
    string OriginalLanguage,
    IEnumerable<BookSectionOutlineLayerDocument>? Layers)
{
    public IEnumerable<BookSectionOutlineLayerDocument> ReadLayers() =>
        Layers
        ?? [new BookSectionOutlineLayerDocument(PackId, Kind, Position, ChapterTitle, Title, Page, Images, OriginalLanguage)];
}
