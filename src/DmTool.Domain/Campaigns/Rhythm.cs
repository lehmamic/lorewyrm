namespace DmTool.Domain.Campaigns;

public sealed class Rhythm
{
    public const int MaxSlots = 7;

    private Rhythm(RhythmKind kind, IReadOnlyList<RhythmSlot> slots)
    {
        Kind = kind;
        Slots = slots;
    }

    public static Rhythm ByArrangement { get; } = new(RhythmKind.ByArrangement, []);

    public RhythmKind Kind { get; }

    public IReadOnlyList<RhythmSlot> Slots { get; }

    public static Rhythm Create(RhythmKind kind, IEnumerable<RhythmSlot> slots)
    {
        if (!Enum.IsDefined(kind))
        {
            throw new DomainException("The kind of a rhythm is not known.");
        }

        var list = slots.ToList();

        if (kind == RhythmKind.ByArrangement)
        {
            return list.Count == 0
                ? ByArrangement
                : throw new DomainException("A rhythm by arrangement has no fixed slots.");
        }

        if (list.Count == 0)
        {
            throw new DomainException("A weekly or monthly rhythm needs at least one slot.");
        }

        if (list.Count > MaxSlots)
        {
            throw new DomainException($"A rhythm has at most {MaxSlots} slots.");
        }

        if (list.Any(slot => slot.Day == NodaTime.IsoDayOfWeek.None))
        {
            throw new DomainException("Every slot of a rhythm needs a day of the week.");
        }

        var normalized = list
            .Select(slot => slot with
            {
                Weeks = kind == RhythmKind.Monthly ? slot.Weeks.Distinct().Order().ToList() : [],
            })
            .ToList();

        if (kind == RhythmKind.Monthly && normalized.Any(slot => slot.Weeks.Count == 0))
        {
            throw new DomainException("Every slot of a monthly rhythm needs at least one week of the month.");
        }

        return new Rhythm(kind, normalized);
    }
}
