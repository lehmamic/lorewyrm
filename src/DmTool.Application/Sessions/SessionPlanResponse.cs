namespace DmTool.Application.Sessions;

public sealed record SessionPlanResponse(
    SessionReferenceResponse? StartScene,
    IReadOnlyList<SessionReferenceResponse> ExpectedScenes,
    IReadOnlyList<PrepTaskResponse> PrepTasks,
    SessionGuestWorldResponse? GuestWorld);
