namespace DmTool.Domain.Compendium;

public sealed record BookSectionOutline(
    BookSectionId Id,
    SourceKind Kind,
    int Position,
    LocalizedText ChapterTitle,
    LocalizedText Title,
    int? Page,
    string OriginalLanguage)
{
    public bool IsOpen(SourceAccess access) => access.IsUnlocked(Id.BookId, Kind);
}
