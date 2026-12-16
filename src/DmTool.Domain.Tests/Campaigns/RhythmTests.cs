using DmTool.Domain.Campaigns;
using NodaTime;

namespace DmTool.Domain.Tests.Campaigns;

public sealed class RhythmTests
{
    private static readonly LocalTime Evening = new(19, 0);

    [Fact]
    public void RejectsAnUnknownKind() =>
        Assert.Throws<DomainException>(() =>
            Rhythm.Create((RhythmKind)42, [new RhythmSlot(IsoDayOfWeek.Friday, Evening, [])]));

    [Fact]
    public void ByArrangementHasNoSlots()
    {
        Assert.Same(Rhythm.ByArrangement, Rhythm.Create(RhythmKind.ByArrangement, []));
        Assert.Throws<DomainException>(() =>
            Rhythm.Create(RhythmKind.ByArrangement, [new RhythmSlot(IsoDayOfWeek.Friday, Evening, [])]));
    }

    [Theory]
    [InlineData(RhythmKind.Weekly)]
    [InlineData(RhythmKind.Monthly)]
    public void FixedRhythmsNeedASlot(RhythmKind kind) => Assert.Throws<DomainException>(() => Rhythm.Create(kind, []));

    [Fact]
    public void WeeklySlotsDropWeeks()
    {
        var rhythm = Rhythm.Create(RhythmKind.Weekly, [new RhythmSlot(IsoDayOfWeek.Friday, Evening, [MonthWeek.First])]);

        Assert.Empty(rhythm.Slots.Single().Weeks);
    }

    [Fact]
    public void MonthlySlotsNeedWeeksAndAreSorted()
    {
        Assert.Throws<DomainException>(() =>
            Rhythm.Create(RhythmKind.Monthly, [new RhythmSlot(IsoDayOfWeek.Friday, Evening, [])]));

        var rhythm = Rhythm.Create(
            RhythmKind.Monthly, [new RhythmSlot(IsoDayOfWeek.Friday, Evening, [MonthWeek.Last, MonthWeek.First, MonthWeek.Last])]);

        Assert.Equal([MonthWeek.First, MonthWeek.Last], rhythm.Slots.Single().Weeks);
    }

    [Fact]
    public void RejectsMoreThanSevenSlotsAndMissingDays()
    {
        Assert.Throws<DomainException>(() =>
            Rhythm.Create(RhythmKind.Weekly, Enumerable.Repeat(new RhythmSlot(IsoDayOfWeek.Monday, Evening, []), 8)));
        Assert.Throws<DomainException>(() =>
            Rhythm.Create(RhythmKind.Weekly, [new RhythmSlot(IsoDayOfWeek.None, Evening, [])]));
    }
}
