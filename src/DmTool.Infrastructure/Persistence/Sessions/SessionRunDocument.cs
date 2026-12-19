using DmTool.Domain.Sessions;

namespace DmTool.Infrastructure.Persistence.Sessions;

internal sealed record SessionRunDocument(
    IReadOnlyList<SessionPathStepDocument> Path, string Notes, IReadOnlyList<SessionFightDocument> Fights)
{
    public static SessionRunDocument From(SessionRun run) =>
        new(
            [.. run.Path.Select(step => new SessionPathStepDocument(step.Id, step.SceneId, step.Note, step.At))],
            run.Notes,
            [.. run.Fights.Select(SessionFightDocument.From)]);

    public SessionRun ToRun() =>
        new(
            [.. Path.Select(step => new SessionPathStep(step.Id, step.SceneId, step.Note, step.At))],
            Notes,
            [.. Fights.Select(fight => fight.ToFight())]);
}
