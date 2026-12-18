using DmTool.Domain.Compendium;

namespace DmTool.Infrastructure.Persistence.Compendium;

internal sealed record BookSectionOutlineDocument(
    string Id,
    SourceKind Kind,
    int Position,
    Dictionary<string, string> ChapterTitle,
    Dictionary<string, string> Title,
    int? Page,
    string OriginalLanguage)
{
    public BookSectionOutline ToOutline() =>
        new(
            BookSectionId.From(Id),
            Kind,
            Position,
            LocalizedTexts.FromDocument(ChapterTitle)!,
            LocalizedTexts.FromDocument(Title)!,
            Page,
            OriginalLanguage);
}
