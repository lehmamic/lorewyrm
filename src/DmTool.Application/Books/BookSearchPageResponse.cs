namespace DmTool.Application.Books;

public sealed record BookSearchPageResponse(
    IReadOnlyList<BookSearchHitResponse> Hits, int TotalCount, int Offset, bool HasNextPage);
