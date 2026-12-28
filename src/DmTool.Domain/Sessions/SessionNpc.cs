using DmTool.Domain.Articles;

namespace DmTool.Domain.Sessions;

public readonly record struct SessionNpc(ArticleId SceneId, ArticleId NpcId);
