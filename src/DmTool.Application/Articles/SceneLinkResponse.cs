namespace DmTool.Application.Articles;

public sealed record SceneLinkResponse(Guid SourceId, Guid TargetId, string? Condition);
