using DmTool.Application.Articles;
using DmTool.Domain.Articles;

namespace DmTool.Server.GraphQL.Articles;

[GraphQLName("AssignedNpc")]
public sealed record AssignedNpcModel(
    [property: ID("Article")] ArticleId NpcId,
    string Name,
    string? Role,
    string? Summary,
    [property: ID("Article"), GraphQLDescription("The article that holds the NPC: this one or a plot above it.")] ArticleId SourceId,
    string SourceName)
{
    public static AssignedNpcModel From(AssignedNpcResponse npc) =>
        new(
            ArticleId.From(npc.NpcId),
            npc.Name,
            npc.Role,
            npc.Summary,
            ArticleId.From(npc.SourceId),
            npc.SourceName);
}
