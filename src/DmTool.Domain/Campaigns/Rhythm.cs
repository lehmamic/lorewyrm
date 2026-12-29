using NodaTime;

namespace DmTool.Domain.Campaigns;

public sealed class Rhythm
{
    public const int MaxSlots = 7;

    private const int DaysPerWeek = 7;

    private static readonly IReadOnlyList<MonthWeek[]> EveryTwoWeeks =
    [
        [MonthWeek.First, MonthWeek.Third],
        [MonthWeek.Second, MonthWeek.Fourth],
        [MonthWeek.Second, MonthWeek.Last],
    ];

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

        if (list.Any(slot => slot.Day == IsoDayOfWeek.None))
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

    public IReadOnlyList<LocalDateTime> NextDates(LocalDateTime after, int count, IReadOnlySet<LocalDate> taken)
    {
        var dates = new List<LocalDateTime>();

        if (Slots.Count == 0)
        {
            return dates;
        }

        var blocked = taken.Select(PeriodOf).Distinct().ToList();

        for (var day = after.Date; dates.Count < count; day = day.PlusDays(1))
        {
            if (!blocked.Exists(period => period.Contains(day)))
            {
                dates.AddRange(Slots
                    .Where(slot => FallsOn(slot, day))
                    .Select(slot => day + slot.Time)
                    .Where(date => date > after)
                    .Distinct()
                    .Order()
                    .Take(count - dates.Count));
            }

            if (day == LocalDate.MaxIsoValue)
            {
                break;
            }
        }

        return dates;
    }

    private DateInterval PeriodOf(LocalDate date)
    {
        var weeks = Slots.SelectMany(slot => slot.Weeks).Distinct().Order().ToList();

        return weeks.Count switch
        {
            1 => new DateInterval(
                new LocalDate(date.Year, date.Month, 1),
                new LocalDate(date.Year, date.Month, date.Calendar.GetDaysInMonth(date.Year, date.Month))),
            2 when EveryTwoWeeks.Any(pair => pair.SequenceEqual(weeks)) =>
                new DateInterval(Shift(date, -DaysPerWeek), Shift(date, DaysPerWeek - 1)),
            _ => new DateInterval(
                Shift(date, IsoDayOfWeek.Monday - date.DayOfWeek), Shift(date, IsoDayOfWeek.Sunday - date.DayOfWeek)),
        };
    }

    private static LocalDate Shift(LocalDate date, int days)
    {
        if (days > 0)
        {
            return date > LocalDate.MaxIsoValue.PlusDays(-days) ? LocalDate.MaxIsoValue : date.PlusDays(days);
        }

        return date < LocalDate.MinIsoValue.PlusDays(-days) ? LocalDate.MinIsoValue : date.PlusDays(days);
    }

    private static MonthWeek? WeekOfMonth(LocalDate day) =>
        ((day.Day - 1) / DaysPerWeek) switch
        {
            0 => MonthWeek.First,
            1 => MonthWeek.Second,
            2 => MonthWeek.Third,
            3 => MonthWeek.Fourth,
            _ => null,
        };

    private static bool IsLastOfItsWeekday(LocalDate day) =>
        day.Day + DaysPerWeek > day.Calendar.GetDaysInMonth(day.Year, day.Month);

    private bool FallsOn(RhythmSlot slot, LocalDate day) =>
        slot.Day == day.DayOfWeek
        && (Kind != RhythmKind.Monthly
            || (WeekOfMonth(day) is { } week && slot.Weeks.Contains(week))
            || (IsLastOfItsWeekday(day) && slot.Weeks.Contains(MonthWeek.Last)));
}
