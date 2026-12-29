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
    [property: GraphQLDescription("The article the NPC belongs to, or null when there is none the viewer may open.")]
    NpcParentModel? Parent,
    [property: GraphQLDeprecated("Use faction.")] string? Affiliation,
    [property: GraphQLDeprecated("Use location.")] string? Residence,
    [property: GraphQLDescription("Names, aliases and short descriptions in the languages that are not shown, so that a search finds them.")]
    IReadOnlyList<string> SearchTexts)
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
            npc.Parent is { } parent ? NpcParentModel.From(parent) : null,
            npc.Faction,
            npc.Location,
            npc.SearchTexts);
}
