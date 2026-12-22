using DmTool.Application.Articles;
using DmTool.Domain.Articles;

namespace DmTool.Server.GraphQL.Articles;

[GraphQLName("NpcSummary")]
[GraphQLDescription("An NPC in a list, with the names of the articles it refers to, as far as the viewer may open them.")]
public sealed record NpcSummaryModel(
    [property: ID("Article")] ArticleId ArticleId,
    string Name,
    string? Summary,
    ArticleStatusModel Status,
    [property: GraphQLDeprecated("Use status, PUBLISHED means the players can read it.")] bool IsReleased,
    string? Role,
    string? Faction,
    string? Location,
    [property: GraphQLDeprecated("Use faction.")] string? Affiliation,
    [property: GraphQLDeprecated("Use location.")] string? Residence)
{
    public static NpcSummaryModel From(NpcSummaryResponse npc) =>
        new(
            ArticleId.From(npc.Id),
            npc.Name,
            npc.Summary,
            ArticleStatusModels.From(npc.Status),
            npc.IsReleased,
            npc.Role,
            npc.Faction,
            npc.Location,
            npc.Faction,
            npc.Location);
}
