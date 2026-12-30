using NodaTime;

namespace DmTool.Domain.Characters;

public sealed record WorkflowDraft(
    string WorkflowId, string StepId, string State, Instant UpdatedAt, CreationLevels? Levels = null)
{
    public CreationLevels CreationLevels => Levels ?? CreationLevels.None;

    // Of the draft itself, then of the other levels of a creation, in the order that WithStates takes
    public IReadOnlyList<string> States => [State, .. CreationLevels.States];

    public WorkflowDraft WithStates(IReadOnlyList<string> states) =>
        this with { State = states[0], Levels = Levels?.WithStates([.. states.Skip(1)]) };

    public WorkflowDraft MapStates(Func<string, string> map) => WithStates([.. States.Select(map)]);
}
