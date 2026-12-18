using NodaTime;

namespace DmTool.Application.Sessions;

public sealed record SessionPathStepResponse(
    Guid Id, Guid? SceneId, string? SceneName, bool IsSceneAvailable, string? Note, Instant At);
