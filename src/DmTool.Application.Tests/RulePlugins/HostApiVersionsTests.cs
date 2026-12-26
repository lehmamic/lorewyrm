using System.Text.Json;
using DmTool.Application.RulePlugins;
using DmTool.Domain.RulePlugins;
using DmTool.Testing;

namespace DmTool.Application.Tests.RulePlugins;

public sealed class HostApiVersionsTests
{
    [Theory]
    [InlineData("1.0")]
    [InlineData("1.23")]
    public void SupportsPluginsOfEarlierMinors(string api) =>
        Assert.True(HostApiVersions.Compatibility.IsSupported(ApiVersion.From(api)));

    [Fact]
    public void TheNpmPackageHasTheHighestSupportedApiVersion()
    {
        using var package = JsonDocument.Parse(File.ReadAllText(
            Path.Combine(Repository.Root, "src", "packages", "plugin-api", "package.json")));
        var version = Version.Parse(package.RootElement.GetProperty("version").GetString()!);

        var highest = HostApiVersions.Supported.OrderBy(supported => (supported.Major, supported.Minor)).Last();

        Assert.Equal((highest.Major, highest.Minor), (version.Major, version.Minor));
    }
}
