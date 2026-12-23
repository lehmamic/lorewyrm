namespace DmTool.Application.Books;

public sealed record BookConflictResponse(
    string ShownBookId,
    string ShownBookName,
    string ReplacedBookId,
    string ReplacedBookName,
    IReadOnlyList<ConflictingEntryResponse> Entries);
