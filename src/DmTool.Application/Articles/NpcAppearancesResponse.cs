using DmTool.Application.Encounters;

namespace DmTool.Application.Articles;

public sealed record NpcAppearancesResponse(
    IReadOnlyList<ArticleSummaryResponse> Articles,
    IReadOnlyList<EncounterLinkResponse> Encounters,
    IReadOnlyList<Guid> AssignedArticleIds);
