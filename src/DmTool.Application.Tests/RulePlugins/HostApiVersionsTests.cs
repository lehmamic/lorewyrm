using System.Text.Json;
using DmTool.Application.RulePlugins;
using DmTool.Testing;

namespace DmTool.Application.Tests.RulePlugins;

public sealed class HostApiVersionsTests
{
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
