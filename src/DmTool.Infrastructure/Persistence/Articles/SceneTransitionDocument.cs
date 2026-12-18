using DmTool.Domain.Articles;

namespace DmTool.Infrastructure.Persistence.Articles;

internal sealed record SceneTransitionDocument(ArticleId Target, string? Condition);
