using DmTool.Domain.RulePlugins;
using static DmTool.Domain.Tests.RulePlugins.RulePluginFactory;

namespace DmTool.Domain.Tests.RulePlugins;

public sealed class PluginUpdatePolicyTests
{
    private static readonly RulePlugin[] Installed =
        [Plugin("0.1.0"), Plugin("1.0.0"), Plugin("1.2.0"), Plugin("1.10.1"), Plugin("2.0.0"), Plugin("3.0.0")];

    [Fact]
    public void ResolvesTheHighestVersionWithinThePinnedMajor()
    {
        Assert.Equal("1.10.1", PluginUpdatePolicy.Resolve(Installed, 1)!.Manifest.Version.Value);
        Assert.Equal("2.0.0", PluginUpdatePolicy.Resolve(Installed, 2)!.Manifest.Version.Value);
        Assert.Null(PluginUpdatePolicy.Resolve(Installed, 4));
    }

    [Theory]
    [InlineData("1.0", 1, "1.0.0")]
    [InlineData("1.2", 1, "1.1.0")]
    [InlineData("1.3", 1, "1.2.0")]
    [InlineData("1.3", 2, null)]
    [InlineData("1.3,2.0", 2, "2.0.0")]
    [InlineData("2.0", 1, null)]
    public void ResolvesTheHighestVersionTheClientCanRun(string client, int major, string? expected)
    {
        RulePlugin[] installed =
        [
            Plugin("1.0.0", "1.0"), Plugin("1.1.0", "1.2"), Plugin("1.2.0", "1.3"), Plugin("1.3.0-beta.1", "1.0"),
            Plugin("2.0.0", "2.0"),
        ];

        var resolved = PluginUpdatePolicy.Resolve(
            installed, major, new PluginCompatibility([.. client.Split(',').Select(ApiVersion.From)]));

        Assert.Equal(expected, resolved?.Manifest.Version.Value);
    }

    [Fact]
    public void ReportsTheHighestHigherMajorAsPendingUpgrade()
    {
        Assert.Equal("3.0.0", PluginUpdatePolicy.PendingUpgrade(Installed, 1)!.Manifest.Version.Value);
        Assert.Null(PluginUpdatePolicy.PendingUpgrade(Installed, 3));
    }

    [Fact]
    public void ResolvesInitialDevelopmentVersionsForMajorOne() =>
        Assert.Equal("0.2.0", PluginUpdatePolicy.Resolve([Plugin("0.1.0"), Plugin("0.2.0")], 1)!.Manifest.Version.Value);

    [Fact]
    public void FindsTheLatestMajorOrOneWhenNothingIsInstalled()
    {
        Assert.Equal(3, PluginUpdatePolicy.LatestMajor(Installed));
        Assert.Equal(1, PluginUpdatePolicy.LatestMajor([Plugin("0.1.0")]));
        Assert.Equal(1, PluginUpdatePolicy.LatestMajor([]));
    }

    [Fact]
    public void SkipsAPrereleaseWithinThePinnedMajor() =>
        Assert.Equal(
            "1.0.0",
            PluginUpdatePolicy.Resolve([Plugin("1.0.0"), Plugin("1.1.0-beta.1")], 1)!.Manifest.Version.Value);

    [Fact]
    public void IgnoresAPrereleaseOfTheNextMajor()
    {
        RulePlugin[] installed = [Plugin("1.0.0"), Plugin("2.0.0-rc.1")];

        Assert.Null(PluginUpdatePolicy.PendingUpgrade(installed, 1));
        Assert.Equal(1, PluginUpdatePolicy.LatestMajor(installed));
    }

    [Fact]
    public void ResolvesNothingWhenOnlyPrereleasesAreInstalled() =>
        Assert.Null(PluginUpdatePolicy.Resolve([Plugin("1.0.0-beta.1"), Plugin("1.0.0-rc.1")], 1));

    [Theory]
    [InlineData("the same API", "1.0.0/1.2 1.1.0/1.2", "1.1.0", "1.0.0>1.1.0")]
    [InlineData("an older API", "1.0.0/1.2 1.1.0/1.0", "1.1.0", "1.0.0>1.1.0")]
    [InlineData("a newer API", "1.0.0/1.1 1.1.0/1.2", "1.1.0", "")]
    [InlineData("the highest version per older API", "1.9.0/1.1 1.10.0/1.1 1.11.0/1.2 1.12.0/1.3", "1.12.0", "1.9.0>1.10.0")]
    [InlineData("several APIs at once", "1.0.0/1.1 1.1.0/1.2 1.2.0/1.3 1.3.0/1.1", "1.3.0", "1.0.0>1.3.0 1.1.0>1.3.0 1.2.0>1.3.0")]
    [InlineData("another major line", "1.0.0/1.0 1.1.0/1.0 2.0.0/1.0", "2.0.0", "")]
    [InlineData("initial development", "0.1.0/1.0 1.0.0/1.0", "1.0.0", "0.1.0>1.0.0")]
    [InlineData("another API major", "1.0.0/1.5 1.1.0/2.0", "1.1.0", "")]
    [InlineData("a prerelease after a release", "1.0.0/1.0 1.1.0-beta.1/1.0", "1.1.0-beta.1", "")]
    [InlineData("a prerelease after two releases", "1.0.0/1.0 1.1.0/1.0 1.2.0-beta.1/1.0", "1.2.0-beta.1", "")]
    [InlineData("a release after a prerelease", "1.0.0-rc.1/1.0 1.0.0/1.0", "1.0.0", "1.0.0-rc.1>1.0.0")]
    [InlineData("a prerelease after a prerelease", "1.0.0-rc.1/1.0 1.0.0-rc.2/1.0", "1.0.0-rc.2", "1.0.0-rc.1>1.0.0-rc.2")]
    [InlineData("a lower version installed later", "1.2.0/1.0 1.1.0/1.0", "1.1.0", "")]
    public void SupersedesOlderVersionsOfTheMajorLine(string name, string installed, string by, string expected)
    {
        RulePlugin[] plugins =
        [
            .. installed.Split(' ').Select(plugin => plugin.Split('/')).Select(parts => Plugin(parts[0], parts[1])),
        ];

        var superseded = PluginUpdatePolicy.Superseded(plugins, plugins.Single(plugin => plugin.Manifest.Version.Value == by));

        var actual = superseded.Select(item => $"{item.Plugin.Manifest.Version.Value}>{item.By.Manifest.Version.Value}");
        Assert.True(expected == string.Join(' ', actual), $"{name}: {string.Join(' ', actual)}");
    }

    [Fact]
    public void SupersedesNothingOfAnotherSystem()
    {
        var by = Plugin("1.1.0");

        Assert.Empty(PluginUpdatePolicy.Superseded([Plugin("1.0.0", system: "chess"), by], by));
    }
}
