using DmTool.Application.Sessions;
using DmTool.Domain.Articles;

namespace DmTool.Server.GraphQL.Sessions;

[GraphQLName("SessionNpc")]
[GraphQLDescription("An NPC that is in a scene for one session only.")]
public sealed record SessionNpcModel(
    [property: ID("Article")] ArticleId SceneId,
    [property: ID("Article")] ArticleId NpcId,
    string Name)
{
    public static SessionNpcModel From(SessionNpcResponse npc) =>
        new(ArticleId.From(npc.SceneId), ArticleId.From(npc.NpcId), npc.Name);
}
