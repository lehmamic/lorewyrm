using DmTool.Application.Appearances;
using DmTool.Application.RuleSystems;
using DmTool.Application.Worlds;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using NodaTime;

namespace DmTool.Application.Campaigns;

public sealed record CampaignResponse(
    Guid Id,
    WorldSummaryResponse World,
    CampaignKind Kind,
    string Name,
    string? Pitch,
    RuleSystemResponse RuleSystem,
    int RuleSystemMajor,
    int StartLevel,
    PartyResponse Party,
    RhythmResponse Rhythm,
    AppearanceResponse Appearance,
    CampaignRole? ViewerRole,
    bool ViewerCanEdit,
    bool ViewerCanDelete,
    Instant CreatedAt,
    Instant? UpdatedAt,
    bool HasBookOrder,
    IReadOnlyList<RuleOptionResponse> RuleOptions,
    bool IsRhythmChosen);
