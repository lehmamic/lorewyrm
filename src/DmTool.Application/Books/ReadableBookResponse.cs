namespace DmTool.Application.Books;

public sealed record ReadableBookResponse(
    string BookId, string Name, bool IsLicensed, IReadOnlyList<ReadableChapterResponse> Chapters);
