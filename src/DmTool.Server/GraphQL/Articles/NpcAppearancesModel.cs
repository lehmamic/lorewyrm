using DmTool.Application.Articles;
using DmTool.Domain.Articles;

namespace DmTool.Server.GraphQL.Articles;

[GraphQLName("NpcAppearances")]
public sealed record NpcAppearancesModel(
    [property: GraphQLDescription("The plots and scenes that name the NPC, link to it, hold it or fight with it.")]
    IReadOnlyList<ArticleSummaryModel> Articles,
    IReadOnlyList<NpcEncounterModel> Encounters,
    [property: ID("Article"), GraphQLDescription("The plots and scenes among them that the NPC is assigned to.")]
    IReadOnlyList<ArticleId> AssignedArticleIds)
{
    public static NpcAppearancesModel From(NpcAppearancesResponse appearances) =>
        new(
            [.. appearances.Articles.Select(ArticleSummaryModel.From)],
            [.. appearances.Encounters.Select(NpcEncounterModel.From)],
            [.. appearances.AssignedArticleIds.Select(ArticleId.From)]);
}
