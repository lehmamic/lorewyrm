using DmTool.Domain.Articles;

namespace DmTool.Domain.Tests.Articles;

public sealed class LootChangeTests
{
    [Fact]
    public void TakesOutTheLastMatchOfEachRemovedOneAndAppendsTheAddedOnes() =>
        Assert.Equal(
            ["a1", "b1", "c1"],
            LootChange.Apply(["a1", "b1", "a2"], ['a', 'x'], item => item[0], ["c1"]));

    [Fact]
    public void RemovingTheSameTwiceTakesOutTwo() =>
        Assert.Equal(["a1"], LootChange.Apply(["a1", "a2", "a3"], ['a', 'a'], item => item[0], []));
}
