namespace DmTool.Application.Books;

public sealed record BookSectionResponse(
    string BookId,
    string ChapterId,
    string SectionId,
    string ChapterTitle,
    string Title,
    string Text,
    string Language,
    int? Page,
    IReadOnlyList<BookSectionImageResponse> Images,
    BookSectionLinkResponse? Previous,
    BookSectionLinkResponse? Next);
