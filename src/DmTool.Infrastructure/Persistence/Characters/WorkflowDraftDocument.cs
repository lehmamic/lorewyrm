using DmTool.Domain.Characters;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Characters;

internal sealed record WorkflowDraftDocument(
    string WorkflowId, string StepId, string State, Instant UpdatedAt, CreationLevelsDocument? Levels = null)
{
    public static WorkflowDraftDocument? From(WorkflowDraft? draft) =>
        draft is null
            ? null
            : new(
                draft.WorkflowId,
                draft.StepId,
                draft.State,
                draft.UpdatedAt,
                draft.CreationLevels.IsEmpty ? null : CreationLevelsDocument.From(draft.CreationLevels));

    public WorkflowDraft ToDraft() => new(WorkflowId, StepId, State, UpdatedAt, Levels?.ToLevels());
}
