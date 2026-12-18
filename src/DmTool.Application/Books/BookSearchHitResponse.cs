namespace DmTool.Application.Books;

public sealed record BookSearchHitResponse(
    string BookId,
    string BookName,
    string ChapterId,
    string ChapterTitle,
    string SectionId,
    string SectionTitle,
    int? Page,
    string Snippet);
