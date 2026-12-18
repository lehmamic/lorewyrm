namespace DmTool.Application.Sessions;

public sealed record SessionVoterResponse(Guid UserId, string? DisplayName, bool IsViewer);
