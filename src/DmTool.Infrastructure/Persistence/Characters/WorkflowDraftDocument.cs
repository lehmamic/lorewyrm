using NodaTime;

namespace DmTool.Infrastructure.Persistence.Characters;

internal sealed record WorkflowDraftDocument(string WorkflowId, string StepId, string State, Instant UpdatedAt);
