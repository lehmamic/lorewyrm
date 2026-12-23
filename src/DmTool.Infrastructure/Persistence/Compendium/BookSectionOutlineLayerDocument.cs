using DmTool.Domain.Compendium;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Compendium;

internal sealed record BookSectionOutlineLayerDocument(
    string PackId,
    SourceKind Kind,
    int Position,
    Dictionary<string, string> ChapterTitle,
    Dictionary<string, string> Title,
    int? Page,
    List<BookSectionImageDocument> Images,
    string OriginalLanguage,
    Instant? RetiredAt = null)
{
    public BookSectionOutline ToOutline(string id) =>
        new(
            BookSectionId.From(id),
            ContentPackId.From(PackId),
            Kind,
            Position,
            LocalizedTexts.FromDocument(ChapterTitle)!,
            LocalizedTexts.FromDocument(Title)!,
            Page,
            OriginalLanguage);
}
