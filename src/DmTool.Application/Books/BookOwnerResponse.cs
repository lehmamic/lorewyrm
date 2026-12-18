namespace DmTool.Application.Books;

public sealed record BookOwnerResponse(Guid UserId, string? DisplayName, string? Email, IReadOnlyList<string> BookIds);
