using DmTool.Server.RulePlugins;

namespace DmTool.Server.Tests.RulePlugins;

public sealed class ClientPluginApiTests
{
    [Theory]
    [InlineData("1.11", "1.11")]
    [InlineData("1.11, 2.0", "1.11|2.0")]
    [InlineData(" 1.11 ,2.0,", "1.11|2.0")]
    [InlineData("latest, 1.11, 1, 0.9, 1.99999999999", "1.11")]
    public void ReadsTheValidVersions(string header, string expected) =>
        Assert.Equal(expected.Split('|'), ClientPluginApi.Parse(header)!.Supported.Select(version => version.Value));

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("latest, 1")]
    public void WithoutAValidVersionTheClientIsUnknown(string? header) => Assert.Null(ClientPluginApi.Parse(header));
}
