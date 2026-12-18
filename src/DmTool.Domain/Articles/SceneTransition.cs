namespace DmTool.Domain.Articles;

public sealed record SceneTransition(ArticleId Target, string? Condition);
