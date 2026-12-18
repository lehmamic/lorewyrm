using DmTool.Domain.Characters;
using NodaTime;

namespace DmTool.Application.Characters;

public sealed record CharacterResponse(
    Guid Id,
    Guid CampaignId,
    string RuleSystemId,
    string? Name,
    CharacterStatus Status,
    string? State,
    WorkflowDraftResponse? Draft,
    bool ViewerCanEdit,
    Instant CreatedAt,
    Instant? UpdatedAt);
