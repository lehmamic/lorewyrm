using DmTool.Server.RulePlugins;

namespace DmTool.Server.Tests.RulePlugins;

public sealed class BuildIdTests
{
    [Theory]
    [InlineData("1.0.0+81fe8eb", "81fe8eb")]
    [InlineData("1.0.0", "1.0.0")]
    public void IsTheCommitOrTheWholeVersion(string informationalVersion, string expected) =>
        Assert.Equal(expected, BuildId.From(informationalVersion));
}
