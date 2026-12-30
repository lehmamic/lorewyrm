using NodaTime;

namespace DmTool.Application.Characters;

// PreviousLevel is set while a creation goes through the levels up to its start level
public sealed record WorkflowDraftResponse(
    string WorkflowId, string StepId, string State, Instant UpdatedAt, string? Kept, string? PreviousLevel = null);
