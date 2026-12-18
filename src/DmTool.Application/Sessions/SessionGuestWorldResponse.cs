namespace DmTool.Application.Sessions;

public sealed record SessionGuestWorldResponse(Guid Id, string Name, bool ViewerCanView);
