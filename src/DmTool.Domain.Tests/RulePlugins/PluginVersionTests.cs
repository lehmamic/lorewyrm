using DmTool.Domain.RulePlugins;
using Vogen;

namespace DmTool.Domain.Tests.RulePlugins;

public sealed class PluginVersionTests
{
    [Fact]
    public void ReadsTheParts()
    {
        var version = PluginVersion.From("2.10.3-beta.1");

        Assert.Equal(2, version.Major);
        Assert.Equal(10, version.Minor);
        Assert.Equal(3, version.Patch);
        Assert.Equal("beta.1", version.Prerelease);
        Assert.True(version.IsPrerelease);
    }

    [Theory]
    [InlineData("1")]
    [InlineData("1.0")]
    [InlineData("01.0.0")]
    [InlineData("1.0.0-")]
    [InlineData("v1.0.0")]
    [InlineData("1.0.0+build")]
    [InlineData("99999999999.0.0")]
    public void RejectsAnInvalidVersion(string value) =>
        Assert.Throws<ValueObjectValidationException>(() => PluginVersion.From(value));

    [Theory]
    [InlineData("1.0.0", "1.0.1")]
    [InlineData("1.0.9", "1.1.0")]
    [InlineData("1.9.0", "1.10.0")]
    [InlineData("1.0.0-alpha", "1.0.0")]
    [InlineData("1.0.0-alpha", "1.0.0-alpha.1")]
    [InlineData("1.0.0-alpha.2", "1.0.0-alpha.10")]
    [InlineData("1.0.0-alpha.1", "1.0.0-beta")]
    [InlineData("1.0.0-1", "1.0.0-alpha")]
    [InlineData("0.9.0", "1.0.0")]
    public void ComparesBySemanticVersionPrecedence(string lower, string higher)
    {
        Assert.True(PluginVersion.From(lower) < PluginVersion.From(higher));
        Assert.True(PluginVersion.From(higher) > PluginVersion.From(lower));
        Assert.Equal(0, PluginVersion.From(lower).CompareTo(PluginVersion.From(lower)));
    }

    [Theory]
    [InlineData("0.1.0", 1)]
    [InlineData("1.4.2", 1)]
    [InlineData("3.0.0", 3)]
    public void CountsInitialDevelopmentVersionsToTheFirstMajorLine(string value, int line) =>
        Assert.Equal(line, PluginVersion.From(value).MajorLine);
}
