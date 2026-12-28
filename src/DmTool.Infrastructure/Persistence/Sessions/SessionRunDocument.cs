using DmTool.Domain.Characters;
using DmTool.Domain.Sessions;

namespace DmTool.Infrastructure.Persistence.Sessions;

internal sealed record SessionRunDocument(
    IReadOnlyList<SessionPathStepDocument> Path,
    string Notes,
    IReadOnlyList<SessionFightDocument> Fights,
    IReadOnlyList<SessionNpcDocument>? Npcs = null,
    IReadOnlyList<CharacterId>? AbsentCharacterIds = null)
{
    public static SessionRunDocument From(SessionRun run) =>
        new(
            [.. run.Path.Select(step => new SessionPathStepDocument(step.Id, step.SceneId, step.Note, step.At))],
            run.Notes,
            [.. run.Fights.Select(SessionFightDocument.From)],
            [.. run.Npcs.Select(npc => new SessionNpcDocument(npc.SceneId, npc.NpcId))],
            [.. run.AbsentCharacterIds]);

    public SessionRun ToRun() =>
        new(
            [.. Path.Select(step => new SessionPathStep(step.Id, step.SceneId, step.Note, step.At))],
            Notes,
            [.. Fights.Select(fight => fight.ToFight())],
            [.. (Npcs ?? []).Select(npc => new SessionNpc(npc.SceneId, npc.NpcId))],
            [.. AbsentCharacterIds ?? []]);
}
