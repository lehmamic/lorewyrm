namespace DmTool.Application.Sessions.Logs;

public sealed record SessionLogAuthorResponse(Guid UserId, string? DisplayName, bool IsViewer);
