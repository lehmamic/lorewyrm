namespace DmTool.Application.Books;

public sealed record ReadableChapterResponse(string ChapterId, string Title, IReadOnlyList<ReadableSectionResponse> Sections);
