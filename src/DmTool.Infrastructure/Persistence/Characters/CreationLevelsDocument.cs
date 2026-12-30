using DmTool.Domain.Characters;

namespace DmTool.Infrastructure.Persistence.Characters;

internal sealed record CreationLevelsDocument(
    IReadOnlyList<PassedLevelDocument> Passed, IReadOnlyList<WaitingLevelDocument> Waiting)
{
    public static CreationLevelsDocument From(CreationLevels levels) =>
        new(
            [.. levels.Passed.Select(level => new PassedLevelDocument(level.WorkflowId, level.StepId, level.State))],
            [.. levels.Waiting.Select(level => new WaitingLevelDocument(level.WorkflowId, level.State, level.Base))]);

    public CreationLevels ToLevels() =>
        new(
            [.. Passed.Select(level => new PassedLevel(level.WorkflowId, level.StepId, level.State))],
            [.. Waiting.Select(level => new WaitingLevel(level.WorkflowId, level.State, level.Base))]);
}
