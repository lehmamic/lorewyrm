namespace DmTool.Application.Books;

public sealed record BookResponse(
    string Id,
    string SystemId,
    string SystemName,
    string Name,
    bool IsLicensed,
    string Version,
    int EntryCount,
    int OwnerCount,
    IReadOnlyList<string> OwnerNames,
    Guid? CoverImageId,
    bool HasText);
