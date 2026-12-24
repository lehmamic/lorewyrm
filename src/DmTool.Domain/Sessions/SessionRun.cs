using DmTool.Domain.Compendium;
using DmTool.Domain.Encounters;

namespace DmTool.Domain.Sessions;

public sealed class SessionRun
{
    public const int MaxSteps = 500;
    public const int NotesMaxLength = 50_000;
    public const int MaxFights = 50;

    public static readonly SessionRun Empty = new([], string.Empty, []);

    public SessionRun(IReadOnlyList<SessionPathStep> path, string notes, IReadOnlyList<SessionFight> fights)
    {
        Path = path;
        Notes = notes;
        Fights = fights;
    }

    public IReadOnlyList<SessionPathStep> Path { get; }

    public string Notes { get; }

    public IReadOnlyList<SessionFight> Fights { get; }

    public SessionFight? FindFight(EncounterId encounterId) =>
        Fights.FirstOrDefault(fight => fight.EncounterId == encounterId);

    internal SessionRun WithEntryReferences(EntryReferenceMap map) =>
        new(
            [.. Path.Select(step => step.WithEntryReferences(map))],
            map("run.notes", EntryReferenceForm.Markdown, Notes, NotesMaxLength),
            [.. Fights.Select(fight => fight.WithEntryReferences(map))]);

    internal SessionRun WithPath(IReadOnlyList<SessionPathStep> path)
    {
        if (path.Count > MaxSteps)
        {
            throw new DomainException($"The path of a session has at most {MaxSteps} steps.");
        }

        return path.DistinctBy(step => step.Id).Count() == path.Count
            ? new SessionRun([.. path], Notes, Fights)
            : throw new DomainException("Every step of the path is listed once.");
    }

    internal SessionRun WithNotes(string notes) =>
        notes.Length > NotesMaxLength
            ? throw new DomainException($"The notes of a session must not exceed {NotesMaxLength} characters.")
            : new SessionRun(Path, notes, Fights);

    internal SessionRun WithStartedFight(EncounterId encounterId, IReadOnlyList<Contender> contenders)
    {
        if (FindFight(encounterId) is { IsEnded: false } running)
        {
            return WithFight(running.Join(contenders));
        }

        var others = Fights.Where(fight => fight.EncounterId != encounterId).ToList();

        return others.Count >= MaxFights
            ? throw new DomainException($"A session has at most {MaxFights} fights.")
            : new SessionRun(Path, Notes, [.. others, SessionFight.Prepare(encounterId, contenders)]);
    }

    internal SessionRun WithChangedFight(EncounterId encounterId, Func<SessionFight, SessionFight> change) =>
        FindFight(encounterId) is { } fight
            ? WithFight(change(fight))
            : throw new DomainException("This fight has not been started.");

    private SessionRun WithFight(SessionFight changed) =>
        new(Path, Notes, [.. Fights.Select(fight => fight.EncounterId == changed.EncounterId ? changed : fight)]);
}
