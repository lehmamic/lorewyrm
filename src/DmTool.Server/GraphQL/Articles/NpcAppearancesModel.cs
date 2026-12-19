using DmTool.Application.Articles;

namespace DmTool.Server.GraphQL.Articles;

[GraphQLName("NpcAppearances")]
public sealed record NpcAppearancesModel(
    [property: GraphQLDescription("The plots and scenes that name the NPC, link to it, hold it or fight with it.")]
    IReadOnlyList<ArticleSummaryModel> Articles,
    IReadOnlyList<NpcEncounterModel> Encounters)
{
    public static NpcAppearancesModel From(NpcAppearancesResponse appearances) =>
        new(
            [.. appearances.Articles.Select(ArticleSummaryModel.From)],
            [.. appearances.Encounters.Select(NpcEncounterModel.From)]);
}
