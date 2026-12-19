using DmTool.Application.Articles;
using DmTool.Domain.Articles;

namespace DmTool.Server.GraphQL.Articles;

[GraphQLName("NpcSummary")]
[GraphQLDescription("An NPC in a list, with the names of the articles it refers to, as far as the viewer may open them.")]
public sealed record NpcSummaryModel(
    [property: ID("Article")] ArticleId ArticleId,
    string Name,
    string? Summary,
    ArticleStatus Status,
    bool IsReleased,
    string? Role,
    string? Affiliation,
    string? Residence)
{
    public static NpcSummaryModel From(NpcSummaryResponse npc) =>
        new(
            ArticleId.From(npc.Id),
            npc.Name,
            npc.Summary,
            npc.Status,
            npc.IsReleased,
            npc.Role,
            npc.Affiliation,
            npc.Residence);
}
