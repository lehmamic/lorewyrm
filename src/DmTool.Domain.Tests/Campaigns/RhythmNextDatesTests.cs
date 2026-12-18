using DmTool.Domain.Campaigns;
using NodaTime;

namespace DmTool.Domain.Tests.Campaigns;

public sealed class RhythmNextDatesTests
{
    private static readonly LocalTime Evening = new(19, 0);
    private static readonly LocalTime Noon = new(12, 0);
    private static readonly HashSet<LocalDate> None = [];

    [Fact]
    public void ByArrangementHasNoDates() =>
        Assert.Empty(Rhythm.ByArrangement.NextDates(new LocalDateTime(2026, 12, 1, 9, 0), 5, None));

    [Fact]
    public void WeeklySlotsAreMergedInOrder()
    {
        var rhythm = Weekly(Slot(IsoDayOfWeek.Friday, Evening), Slot(IsoDayOfWeek.Tuesday, Evening));

        Assert.Equal(
            [At(2026, 12, 4), At(2026, 12, 8), At(2026, 12, 11)],
            rhythm.NextDates(new LocalDateTime(2026, 12, 2, 9, 0), 3, None));
    }

    [Fact]
    public void TwoSlotsOnOneDayAreBothOfferedOnce()
    {
        var rhythm = Weekly(
            Slot(IsoDayOfWeek.Saturday, Evening), Slot(IsoDayOfWeek.Saturday, Noon), Slot(IsoDayOfWeek.Saturday, Noon));

        Assert.Equal(
            [new LocalDate(2026, 12, 5) + Noon, At(2026, 12, 5), new LocalDate(2026, 12, 12) + Noon],
            rhythm.NextDates(new LocalDateTime(2026, 12, 1, 9, 0), 3, None));
    }

    [Theory]
    [InlineData(18, 59, 4)]
    [InlineData(19, 0, 11)]
    public void TodayCountsOnlyWhileItLiesAhead(int hour, int minute, int expectedDay) =>
        Assert.Equal(
            [At(2026, 12, expectedDay)],
            Weekly(Slot(IsoDayOfWeek.Friday, Evening)).NextDates(new LocalDateTime(2026, 12, 4, hour, minute), 1, None));

    [Fact]
    public void TakenDaysAreLeftOut() =>
        Assert.Equal(
            [At(2026, 12, 11), At(2026, 12, 25)],
            Weekly(Slot(IsoDayOfWeek.Friday, Evening)).NextDates(
                new LocalDateTime(2026, 12, 1, 9, 0),
                2,
                new HashSet<LocalDate> { new(2026, 12, 4), new(2026, 12, 18) }));

    [Theory]
    [InlineData(MonthWeek.First, 4)]
    [InlineData(MonthWeek.Second, 11)]
    [InlineData(MonthWeek.Third, 18)]
    [InlineData(MonthWeek.Fourth, 25)]
    [InlineData(MonthWeek.Last, 25)]
    public void MonthlyWeeksCountTheWeekdayOfTheMonth(MonthWeek week, int expectedDay) =>
        Assert.Equal(
            [At(2026, 12, expectedDay)],
            Monthly(Slot(IsoDayOfWeek.Friday, Evening, week)).NextDates(new LocalDateTime(2026, 12, 1, 9, 0), 1, None));

    [Fact]
    public void LastIsTheFifthWeekdayWhenTheMonthHasFive() =>
        Assert.Equal(
            [At(2027, 1, 29), At(2027, 2, 26)],
            Monthly(Slot(IsoDayOfWeek.Friday, Evening, MonthWeek.Last))
                .NextDates(new LocalDateTime(2027, 1, 1, 0, 0), 2, None));

    [Fact]
    public void AWeekThatIsFourthAndLastCountsOnce() =>
        Assert.Equal(
            [At(2026, 12, 25), At(2027, 1, 22), At(2027, 1, 29)],
            Monthly(Slot(IsoDayOfWeek.Friday, Evening, MonthWeek.Fourth, MonthWeek.Last))
                .NextDates(new LocalDateTime(2026, 12, 1, 9, 0), 3, None));

    [Fact]
    public void ALeapFebruaryHasAFifthWeekday() =>
        Assert.Equal(
            [At(2028, 2, 29)],
            Monthly(Slot(IsoDayOfWeek.Tuesday, Evening, MonthWeek.Last))
                .NextDates(new LocalDateTime(2028, 2, 1, 0, 0), 1, None));

    [Fact]
    public void StopsAtTheEndOfTheCalendar() =>
        Assert.Empty(Weekly(Slot(IsoDayOfWeek.Friday, Evening)).NextDates(LocalDate.MaxIsoValue + LocalTime.MaxValue, 3, None));

    private static LocalDateTime At(int year, int month, int day) => new LocalDate(year, month, day) + Evening;

    private static RhythmSlot Slot(IsoDayOfWeek day, LocalTime time, params MonthWeek[] weeks) => new(day, time, weeks);

    private static Rhythm Weekly(params RhythmSlot[] slots) => Rhythm.Create(RhythmKind.Weekly, slots);

    private static Rhythm Monthly(params RhythmSlot[] slots) => Rhythm.Create(RhythmKind.Monthly, slots);
}
