using DmTool.Application.Campaigns;

namespace DmTool.Server.Mcp;

public sealed record CampaignOverview(
    CampaignResponse Campaign,
    IReadOnlyList<OverviewMember> Members,
    IReadOnlyList<OverviewArticle> Articles,
    IReadOnlyList<OverviewEncounter> Encounters,
    IReadOnlyList<OverviewSession> Sessions,
    IReadOnlyList<CharacterSummary> Characters,
    IReadOnlyList<OverviewStatblock> Statblocks);
