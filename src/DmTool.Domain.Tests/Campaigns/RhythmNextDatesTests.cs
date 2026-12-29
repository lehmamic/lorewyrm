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
    public void TakenWeeksAreLeftOut() =>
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

    [Fact]
    public void AMonthlyGameTakesTheWholeMonth()
    {
        var two = new LocalTime(14, 0);
        var taken = new HashSet<LocalDate>
        {
            new(2026, 12, 20), new(2027, 1, 10), new(2027, 2, 6), new(2027, 3, 7),
            new(2027, 4, 11), new(2027, 5, 14), new(2027, 6, 6),
        };

        var dates = Monthly(Slot(IsoDayOfWeek.Sunday, two, MonthWeek.First))
            .NextDates(new LocalDateTime(2026, 12, 21, 0, 0), 4, taken);

        Assert.Equal(
            [
                new LocalDate(2027, 7, 4) + two, new LocalDate(2027, 8, 1) + two,
                new LocalDate(2027, 9, 5) + two, new LocalDate(2027, 10, 3) + two,
            ],
            dates);
    }

    [Theory]
    [InlineData(7, 8)]
    [InlineData(13, 14)]
    public void AWeeklyGameTakesTheWeekFromMondayToSunday(int takenDay, int afterDay) =>
        Assert.Equal(
            [At(2026, 12, 18)],
            Weekly(Slot(IsoDayOfWeek.Friday, Evening)).NextDates(
                new LocalDateTime(2026, 12, afterDay, 0, 0), 1, new HashSet<LocalDate> { new(2026, 12, takenDay) }));

    [Fact]
    public void SlotsInOneFreePeriodAreAllOffered() =>
        Assert.Equal(
            [At(2026, 12, 8), At(2026, 12, 11)],
            Weekly(Slot(IsoDayOfWeek.Tuesday, Evening), Slot(IsoDayOfWeek.Friday, Evening))
                .NextDates(new LocalDateTime(2026, 12, 7, 0, 0), 2, None));

    [Theory]
    [InlineData(-8, true)]
    [InlineData(-7, false)]
    [InlineData(0, false)]
    [InlineData(6, false)]
    [InlineData(7, true)]
    public void AGameEveryTwoWeeksTakesTheTwoWeeksAroundIt(int offset, bool isOffered)
    {
        var candidate = new LocalDate(2027, 1, 15);
        var rhythm = Monthly(Slot(IsoDayOfWeek.Friday, Evening, MonthWeek.First, MonthWeek.Third));

        var next = rhythm.NextDates(
            candidate + LocalTime.Midnight, 1, new HashSet<LocalDate> { candidate.PlusDays(-offset) });

        Assert.Equal(isOffered, next[0] == candidate + Evening);
    }

    [Fact]
    public void AGameThreeWeeksAMonthTakesOnlyTheWeek() =>
        Assert.Equal(
            [At(2026, 12, 11)],
            Monthly(Slot(IsoDayOfWeek.Friday, Evening, MonthWeek.First, MonthWeek.Second, MonthWeek.Third))
                .NextDates(new LocalDateTime(2026, 12, 1, 9, 0), 1, new HashSet<LocalDate> { new(2026, 12, 6) }));

    [Theory]
    [InlineData(MonthWeek.First, MonthWeek.Second, 8, 1)]
    [InlineData(MonthWeek.First, MonthWeek.Third, 15, 1)]
    [InlineData(MonthWeek.Second, MonthWeek.Fourth, 22, 8)]
    [InlineData(MonthWeek.Second, MonthWeek.Last, 29, 8)]
    [InlineData(MonthWeek.Third, MonthWeek.Fourth, 22, 15)]
    public void ASessionLeavesTheOtherDateOfTheMonthFree(MonthWeek first, MonthWeek second, int takenDay, int freeDay) =>
        Assert.Equal(
            [At(2027, 1, freeDay)],
            Monthly(Slot(IsoDayOfWeek.Friday, Evening, first, second)).NextDates(
                new LocalDateTime(2027, 1, 1, 0, 0), 1, new HashSet<LocalDate> { new(2027, 1, takenDay) }));

    [Fact]
    public void AGameInTheLastWeekOfTheCalendarTakesIt() =>
        Assert.Empty(Weekly(Slot(IsoDayOfWeek.Friday, Evening)).NextDates(
            new LocalDateTime(9999, 12, 27, 0, 0), 3, new HashSet<LocalDate> { new(9999, 12, 28) }));

    private static LocalDateTime At(int year, int month, int day) => new LocalDate(year, month, day) + Evening;

    private static RhythmSlot Slot(IsoDayOfWeek day, LocalTime time, params MonthWeek[] weeks) => new(day, time, weeks);

    private static Rhythm Weekly(params RhythmSlot[] slots) => Rhythm.Create(RhythmKind.Weekly, slots);

    private static Rhythm Monthly(params RhythmSlot[] slots) => Rhythm.Create(RhythmKind.Monthly, slots);
}
