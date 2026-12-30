namespace DmTool.Application.Characters.Workflows;

public sealed record WorkflowOptionResponse(
    string Id,
    string Name,
    string? Subtitle,
    string? Text,
    bool IsChosen,
    bool IsAvailable,
    string? Reason,
    bool IsRecommended,
    string? Confirm = null,
    bool? IsEquipped = null,
    string? Roll = null,
    IReadOnlyList<WorkflowPriceResponse>? Prices = null,
    bool IsRepeatable = false,
    string? RepeatReason = null);
