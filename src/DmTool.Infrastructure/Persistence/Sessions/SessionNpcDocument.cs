using DmTool.Domain.Articles;

namespace DmTool.Infrastructure.Persistence.Sessions;

internal sealed record SessionNpcDocument(ArticleId SceneId, ArticleId NpcId);
