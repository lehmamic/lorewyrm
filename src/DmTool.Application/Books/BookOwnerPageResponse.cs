namespace DmTool.Application.Books;

public sealed record BookOwnerPageResponse(
    IReadOnlyList<BookOwnerResponse> Owners,
    int TotalCount,
    int Offset,
    bool HasNextPage);
