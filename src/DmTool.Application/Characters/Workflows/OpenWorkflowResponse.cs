using DmTool.Domain.Characters;

namespace DmTool.Application.Characters.Workflows;

public sealed record OpenWorkflowResponse(
    string WorkflowId,
    string Label,
    string StepId)
{
    internal static OpenWorkflowResponse Of(WorkflowDraft draft, IReadOnlyList<PluginWorkflow> workflows, string locale) =>
        new(
            draft.WorkflowId,
            PluginTexts.In(workflows.FirstOrDefault(workflow => workflow.Id == draft.WorkflowId)?.Label, locale)
                ?? draft.WorkflowId,
            draft.StepId);
}
