namespace DmTool.Application.Articles;

public sealed record SceneTransitionResponse(ArticleSummaryResponse Target, string? Condition);
