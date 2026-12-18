namespace DmTool.Application.Users;

public sealed record UserResponse(Guid Id, string? DisplayName, string? Email, bool IsAdministrator);
