using DmTool.Application.Characters;
using NodaTime;

namespace DmTool.Server.GraphQL.Characters;

[GraphQLName("WorkflowDraft")]
public sealed record WorkflowDraftModel(
    string WorkflowId,
    string StepId,
    string State,
    Instant UpdatedAt,
    [property: GraphQLDescription("JSON, KeptChoices of the plugin API. Null while the character is created.")]
    string? Kept)
{
    public static WorkflowDraftModel From(WorkflowDraftResponse draft) =>
        new(draft.WorkflowId, draft.StepId, draft.State, draft.UpdatedAt, draft.Kept);
}
