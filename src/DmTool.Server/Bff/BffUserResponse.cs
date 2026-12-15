namespace DmTool.Server.Bff;

public sealed record BffUserResponse(string Subject, string? DisplayName, string? Email, Guid Id);
