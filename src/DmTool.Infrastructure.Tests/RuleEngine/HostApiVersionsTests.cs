using System.Text.RegularExpressions;
using DmTool.Application.RulePlugins;

namespace DmTool.Infrastructure.Tests.RuleEngine;

public sealed partial class HostApiVersionsTests
{
    [Fact]
    public void AreTheVersionsOfTheShims()
    {
        var shims = Directory
            .EnumerateFiles(Path.Combine(SystemApiFiles.RepositoryRoot, "src/packages/plugin-api/host"), "shim-v*.js")
            .Select(path => ApiVersionPattern().Match(File.ReadAllText(path)).Groups[1].Value);

        Assert.Equal(
            shims.Order(StringComparer.Ordinal),
            HostApiVersions.Supported.Select(version => version.Value).Order(StringComparer.Ordinal));
    }

    [GeneratedRegex("apiVersion: '([^']+)'")]
    private static partial Regex ApiVersionPattern();
}
