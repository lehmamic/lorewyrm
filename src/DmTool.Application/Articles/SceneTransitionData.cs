using DmTool.Domain.Articles;

namespace DmTool.Application.Articles;

public sealed record SceneTransitionData(ArticleId TargetId, string? Condition);
