using DmTool.Application.Characters;
using NodaTime;

namespace DmTool.Server.GraphQL.Characters;

[GraphQLName("WorkflowDraft")]
public sealed record WorkflowDraftModel(
    string WorkflowId,
    string StepId,
    string State,
    Instant UpdatedAt,
    [property: GraphQLDescription("JSON, KeptChoices of the plugin API. Null on the first level of a creation.")]
    string? Kept,
    [property: GraphQLDescription(
        "JSON, the character on the level below. Set while a creation goes through the level-ups to its start level.")]
    string? PreviousLevel)
{
    public static WorkflowDraftModel From(WorkflowDraftResponse draft) =>
        new(draft.WorkflowId, draft.StepId, draft.State, draft.UpdatedAt, draft.Kept, draft.PreviousLevel);
}
