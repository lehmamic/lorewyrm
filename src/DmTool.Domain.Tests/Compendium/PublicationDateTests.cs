using DmTool.Domain.Compendium;
using NodaTime;

namespace DmTool.Domain.Tests.Compendium;

public sealed class PublicationDateTests
{
    [Fact]
    public void AMonthCountsAsItsFirstDayAndKeepsItsText()
    {
        Assert.Equal(new LocalDate(2024, 9, 1), PublicationDate.From("2024-09").Day);
        Assert.Equal(new LocalDate(2024, 9, 17), PublicationDate.From("2024-09-17").Day);
        Assert.Equal("2024-09", PublicationDate.From("2024-09").Value);
    }

    [Theory]
    [InlineData("")]
    [InlineData("2024")]
    [InlineData("2024-13")]
    [InlineData("2023-02-29")]
    [InlineData("2024-9")]
    [InlineData("-2024-09")]
    [InlineData("2024-09-17\n")]
    public void RefusesWhatIsNoDate(string text) => Assert.False(PublicationDate.TryFrom(text, out _));
}
