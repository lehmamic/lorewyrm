using DmTool.Domain.Articles;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.Encounters;

namespace DmTool.Domain.Sessions;

public sealed class SessionRun
{
    public const int MaxSteps = 500;
    public const int NotesMaxLength = 50_000;
    public const int MaxFights = 50;
    public const int MaxNpcs = 200;
    public const int MaxAbsentCharacters = 200;

    public static readonly SessionRun Empty = new([], string.Empty, [], [], []);

    public SessionRun(
        IReadOnlyList<SessionPathStep> path,
        string notes,
        IReadOnlyList<SessionFight> fights,
        IReadOnlyList<SessionNpc> npcs,
        IReadOnlyList<CharacterId> absentCharacterIds)
    {
        Path = path;
        Notes = notes;
        Fights = fights;
        Npcs = npcs;
        AbsentCharacterIds = absentCharacterIds;
    }

    public IReadOnlyList<SessionPathStep> Path { get; }

    public string Notes { get; }

    public IReadOnlyList<SessionFight> Fights { get; }

    public IReadOnlyList<SessionNpc> Npcs { get; }

    public IReadOnlyList<CharacterId> AbsentCharacterIds { get; }

    public SessionFight? FindFight(EncounterId encounterId) =>
        Fights.FirstOrDefault(fight => fight.EncounterId == encounterId);

    internal SessionRun WithEntryReferences(EntryReferenceMap map) =>
        new(
            [.. Path.Select(step => step.WithEntryReferences(map))],
            map("run.notes", EntryReferenceForm.Markdown, Notes, NotesMaxLength),
            [.. Fights.Select(fight => fight.WithEntryReferences(map))],
            Npcs,
            AbsentCharacterIds);

    internal SessionRun WithPath(IReadOnlyList<SessionPathStep> path)
    {
        if (path.Count > MaxSteps)
        {
            throw new DomainException($"The path of a session has at most {MaxSteps} steps.");
        }

        return path.DistinctBy(step => step.Id).Count() == path.Count
            ? new SessionRun([.. path], Notes, Fights, Npcs, AbsentCharacterIds)
            : throw new DomainException("Every step of the path is listed once.");
    }

    internal SessionRun WithNotes(string notes) =>
        notes.Length > NotesMaxLength
            ? throw new DomainException($"The notes of a session must not exceed {NotesMaxLength} characters.")
            : new SessionRun(Path, notes, Fights, Npcs, AbsentCharacterIds);

    internal SessionRun WithStartedFight(EncounterId encounterId, IReadOnlyList<Contender> contenders) =>
        FindFight(encounterId) is { IsEnded: false } running
            ? WithFight(running.Join(contenders))
            : WithNewFight(encounterId, contenders);

    internal SessionRun WithNewFight(EncounterId encounterId, IReadOnlyList<Contender> contenders)
    {
        if (FindFight(encounterId) is { IsEnded: false })
        {
            throw new DomainException("This fight is already running.");
        }

        var others = Fights.Where(fight => fight.EncounterId != encounterId).ToList();

        return others.Count >= MaxFights
            ? throw new DomainException($"A session has at most {MaxFights} fights.")
            : new SessionRun(Path, Notes, [.. others, SessionFight.Prepare(encounterId, contenders)], Npcs, AbsentCharacterIds);
    }

    internal SessionRun WithChangedFight(EncounterId encounterId, Func<SessionFight, SessionFight> change) =>
        FindFight(encounterId) is { } fight
            ? WithFight(change(fight))
            : throw new DomainException("This fight has not been started.");

    internal SessionRun WithNpcMaximum(ArticleId npcId, int? maximum) =>
        new(
            Path,
            Notes,
            [.. Fights.Select(fight => fight.IsEnded ? fight : fight.WithNpcMaximum(npcId, maximum))],
            Npcs,
            AbsentCharacterIds);

    internal SessionRun WithNpc(SessionNpc npc)
    {
        if (Npcs.Contains(npc))
        {
            return this;
        }

        return Npcs.Count >= MaxNpcs
            ? throw new DomainException($"A session has at most {MaxNpcs} added NPCs.")
            : new SessionRun(Path, Notes, Fights, [.. Npcs, npc], AbsentCharacterIds);
    }

    internal SessionRun WithoutNpc(SessionNpc npc) =>
        Npcs.Contains(npc) ? new SessionRun(Path, Notes, Fights, [.. Npcs.Where(known => known != npc)], AbsentCharacterIds) : this;

    internal SessionRun WithAbsentCharacter(CharacterId characterId)
    {
        if (AbsentCharacterIds.Contains(characterId))
        {
            return this;
        }

        return AbsentCharacterIds.Count >= MaxAbsentCharacters
            ? throw new DomainException($"A session has at most {MaxAbsentCharacters} absent characters.")
            : new SessionRun(Path, Notes, Fights, Npcs, [.. AbsentCharacterIds, characterId]);
    }

    internal SessionRun WithoutAbsentCharacter(CharacterId characterId) =>
        AbsentCharacterIds.Contains(characterId)
            ? new SessionRun(Path, Notes, Fights, Npcs, [.. AbsentCharacterIds.Where(known => known != characterId)])
            : this;

    private SessionRun WithFight(SessionFight changed) =>
        new(Path, Notes, [.. Fights.Select(fight => fight.EncounterId == changed.EncounterId ? changed : fight)], Npcs, AbsentCharacterIds);
}
