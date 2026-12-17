using DmTool.Domain.RulePlugins;

namespace DmTool.Domain.Tests.RulePlugins;

public sealed class PluginCompatibilityTests
{
    private static readonly PluginCompatibility Host = new([ApiVersion.From("1.1"), ApiVersion.From("2.0")]);

    [Theory]
    [InlineData("1.0", true)]
    [InlineData("1.1", true)]
    [InlineData("1.2", false)]
    [InlineData("2.0", true)]
    [InlineData("2.1", false)]
    [InlineData("3.0", false)]
    public void SupportsTheSameMajorUpToTheHostMinor(string api, bool supported) =>
        Assert.Equal(supported, Host.IsSupported(ApiVersion.From(api)));
}
