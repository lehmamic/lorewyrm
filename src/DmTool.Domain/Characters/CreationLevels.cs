namespace DmTool.Domain.Characters;

// The other levels of a creation that starts higher: those below the open draft, and those above it that wait after a step back
public sealed record CreationLevels(IReadOnlyList<PassedLevel> Passed, IReadOnlyList<WaitingLevel> Waiting)
{
    public static readonly CreationLevels None = new([], []);

    public bool IsEmpty => Passed.Count == 0 && Waiting.Count == 0;

    public IReadOnlyList<string> States =>
        [.. Passed.Select(level => level.State), .. Waiting.SelectMany(level => new[] { level.State, level.Base })];

    public CreationLevels WithStates(IReadOnlyList<string> states) =>
        new(
            [.. Passed.Select((level, index) => level with { State = states[index] })],
            [
                .. Waiting.Select((level, index) => level with
                {
                    State = states[Passed.Count + (2 * index)],
                    Base = states[Passed.Count + (2 * index) + 1],
                }),
            ]);

    public bool Equals(CreationLevels? other) =>
        other is not null && Passed.SequenceEqual(other.Passed) && Waiting.SequenceEqual(other.Waiting);

    public override int GetHashCode() => HashCode.Combine(Passed.Count, Waiting.Count);
}
