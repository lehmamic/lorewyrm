using DmTool.Application.Campaigns;
using DmTool.Application.Migrations;
using DmTool.Application.RuleSystems;
using DmTool.Domain.Characters;
using NodaTime;

namespace DmTool.Application.Characters;

public sealed record CharacterResponse(
    Guid Id,
    string RuleSystemId,
    RuleSystemResponse RuleSystem,
    string? Name,
    IReadOnlyList<string> Aliases,
    CharacterStatus Status,
    int Level,
    string? State,
    WorkflowDraftResponse? Draft,
    Guid? OwnerId,
    string? OwnerName,
    CharacterCampaignResponse? CurrentCampaign,
    IReadOnlyList<CampaignAssignmentResponse> Assignments,
    CharacterOriginResponse? Origin,
    bool ViewerCanEdit,
    bool ViewerIsOwner,
    bool ViewerCanChangeOwner,
    string? Play,
    CharacterCalculationResponse? Calculation,
    Guid? NpcArticleId,
    Instant CreatedAt,
    Instant? UpdatedAt,
    string StateVersion,
    MigrationHoldResponse? MigrationHold,
    CharacterImagesResponse Images,
    IReadOnlyList<RuleOptionResponse> RuleOptions,
    IReadOnlyList<CharacterAdditionResponse> Additions,
    bool ViewerCanChangeAdditions);
