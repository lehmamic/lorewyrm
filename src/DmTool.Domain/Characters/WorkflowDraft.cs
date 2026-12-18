using NodaTime;

namespace DmTool.Domain.Characters;

public sealed record WorkflowDraft(string WorkflowId, string StepId, string State, Instant UpdatedAt);
