namespace DmTool.Application.Books;

public sealed record ReadableBookResponse(
    string BookId,
    string Name,
    bool IsLicensed,
    string? License,
    string? Attribution,
    IReadOnlyList<ReadableChapterResponse> Chapters,
    Guid? CoverImageId);
