using NodaTime;

namespace DmTool.Application.Characters;

public sealed record WorkflowDraftResponse(string WorkflowId, string StepId, string State, Instant UpdatedAt, string? Kept);
