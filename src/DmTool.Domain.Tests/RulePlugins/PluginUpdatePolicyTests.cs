using DmTool.Domain.RulePlugins;
using static DmTool.Domain.Tests.RulePlugins.RulePluginFactory;

namespace DmTool.Domain.Tests.RulePlugins;

public sealed class PluginUpdatePolicyTests
{
    private static readonly PluginUpdatePolicy Releases = new(PreferPrereleases: false);
    private static readonly PluginUpdatePolicy Prereleases = new(PreferPrereleases: true);

    private static readonly RulePlugin[] Installed =
        [Plugin("0.1.0"), Plugin("1.0.0"), Plugin("1.2.0"), Plugin("1.10.1"), Plugin("2.0.0"), Plugin("3.0.0")];

    [Fact]
    public void ResolvesTheHighestVersionWithinThePinnedMajor()
    {
        Assert.Equal("1.10.1", Releases.Resolve(Installed, 1)!.Manifest.Version.Value);
        Assert.Equal("2.0.0", Releases.Resolve(Installed, 2)!.Manifest.Version.Value);
        Assert.Null(Releases.Resolve(Installed, 4));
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

        var resolved = Releases.Resolve(
            installed, major, new PluginCompatibility([.. client.Split(',').Select(ApiVersion.From)]));

        Assert.Equal(expected, resolved?.Manifest.Version.Value);
    }

    [Fact]
    public void ReportsTheHighestHigherMajorAsPendingUpgrade()
    {
        Assert.Equal("3.0.0", Releases.PendingUpgrade(Installed, 1)!.Manifest.Version.Value);
        Assert.Null(Releases.PendingUpgrade(Installed, 3));
    }

    [Fact]
    public void ResolvesInitialDevelopmentVersionsForMajorOne() =>
        Assert.Equal("0.2.0", Releases.Resolve([Plugin("0.1.0"), Plugin("0.2.0")], 1)!.Manifest.Version.Value);

    [Fact]
    public void FindsTheLatestMajorOrOneWhenNothingIsInstalled()
    {
        Assert.Equal(3, Releases.LatestMajor(Installed));
        Assert.Equal(1, Releases.LatestMajor([Plugin("0.1.0")]));
        Assert.Equal(1, Releases.LatestMajor([]));
    }

    [Fact]
    public void SkipsAPrereleaseWithinThePinnedMajor() =>
        Assert.Equal(
            "1.0.0",
            Releases.Resolve([Plugin("1.0.0"), Plugin("1.1.0-beta.1")], 1)!.Manifest.Version.Value);

    [Fact]
    public void IgnoresAPrereleaseOfTheNextMajor()
    {
        RulePlugin[] installed = [Plugin("1.0.0"), Plugin("2.0.0-rc.1")];

        Assert.Null(Releases.PendingUpgrade(installed, 1));
        Assert.Equal(1, Releases.LatestMajor(installed));
    }

    [Fact]
    public void ResolvesNothingWhenOnlyPrereleasesAreInstalled() =>
        Assert.Null(Releases.Resolve([Plugin("1.0.0-beta.1"), Plugin("1.0.0-rc.1")], 1));

    [Fact]
    public void ChoosesThePrereleaseWhenPrereleasesArePreferred()
    {
        RulePlugin[] installed = [Plugin("1.0.0"), Plugin("1.1.0-dev.1"), Plugin("1.1.0-dev.2"), Plugin("2.0.0-rc.1")];

        Assert.Equal("1.1.0-dev.2", Prereleases.Resolve(installed, 1)!.Manifest.Version.Value);
        Assert.Equal("2.0.0-rc.1", Prereleases.PendingUpgrade(installed, 1)!.Manifest.Version.Value);
        Assert.Equal("2.0.0-rc.1", Prereleases.Latest(installed)!.Manifest.Version.Value);
        Assert.Equal(2, Prereleases.LatestMajor(installed));
        Assert.Equal("1.0.0", Releases.Latest(installed)!.Manifest.Version.Value);
    }

    [Fact]
    public void AReleaseIsHigherThanItsOwnPrereleaseAlsoWhenPrereleasesArePreferred() =>
        Assert.Equal(
            "1.1.0", Prereleases.Resolve([Plugin("1.1.0-dev.1"), Plugin("1.1.0")], 1)!.Manifest.Version.Value);

    [Fact]
    public void APreferredPrereleaseStillHasToFitTheClient()
    {
        var resolved = Prereleases.Resolve(
            [Plugin("1.0.0", "1.0"), Plugin("1.1.0-dev.1", "1.3")], 1, new PluginCompatibility([ApiVersion.From("1.0")]));

        Assert.Equal("1.0.0", resolved?.Manifest.Version.Value);
    }

    [Theory]
    [InlineData("1.0.0", true, true)]
    [InlineData("1.0.0-dev.1", false, true)]
    [InlineData("1.0.0-beta.1", false, true)]
    public void AcceptsPrereleasesOnlyWhenTheyArePreferred(string version, bool withReleases, bool withPrereleases) =>
        Assert.Equal(
            (withReleases, withPrereleases),
            (Releases.Accepts(PluginVersion.From(version)), Prereleases.Accepts(PluginVersion.From(version))));
}
