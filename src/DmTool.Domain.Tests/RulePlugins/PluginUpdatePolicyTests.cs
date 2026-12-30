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

    [Theory]
    [InlineData(1, 1)]
    [InlineData(3, 3)]
    [InlineData(4, 4)]
    public void AnInstalledMajorAndOneAboveAllOthersStay(int pinned, int expected) =>
        Assert.Equal(expected, Releases.PlayableMajor(Installed, pinned));

    [Fact]
    public void ADeletedMajorIsPlayedByTheHighestOne() =>
        Assert.Equal(3, Releases.PlayableMajor([Plugin("2.0.0"), Plugin("3.0.0")], 1));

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

    [Theory]
    [InlineData("nothing installed", "1.0.0", "", false, true)]
    [InlineData("an equal version", "1.0.0", "1.0.0", false, true)]
    [InlineData("a lower release", "1.1.0", "1.0.0", false, true)]
    [InlineData("a higher release", "1.0.0", "1.1.0", false, false)]
    [InlineData("a higher release of another major", "1.0.0", "2.0.0", false, false)]
    [InlineData("a higher prerelease", "1.0.0", "1.1.0-beta.1", false, true)]
    [InlineData("a higher preferred prerelease", "1.0.0", "1.1.0-beta.1", true, false)]
    [InlineData("a prerelease", "1.1.0-beta.1", "1.0.0", false, false)]
    [InlineData("a preferred prerelease", "1.1.0-beta.1", "1.0.0", true, true)]
    public void OnlyTheHighestAcceptedVersionBringsTheCompendium(
        string name, string version, string installed, bool prefersPrereleases, bool expected)
    {
        RulePlugin[] plugins = [.. installed.Split(' ', StringSplitOptions.RemoveEmptyEntries).Select(other => Plugin(other))];

        Assert.True(
            expected == new PluginUpdatePolicy(prefersPrereleases).BringsCompendium(PluginVersion.From(version), plugins), name);
    }

    [Fact]
    public void ResolvesNothingWhenOnlyPrereleasesAreInstalled() =>
        Assert.Null(Releases.Resolve([Plugin("1.0.0-beta.1"), Plugin("1.0.0-rc.1")], 1));

    [Theory]
    [InlineData("the same API", "1.0.0/1.2 1.1.0/1.2", "1.0.0>1.1.0")]
    [InlineData("a newer API", "1.0.0/1.1 1.1.0/1.2 1.2.0/1.3", "1.0.0>1.2.0 1.1.0>1.2.0")]
    [InlineData("another API major", "1.0.0/1.5 1.1.0/2.0", "1.0.0>1.1.0")]
    [InlineData("by number and not by text", "1.9.0/1.0 1.10.0/1.0", "1.9.0>1.10.0")]
    [InlineData("another major line", "1.0.0/1.0 1.1.0/1.0 2.0.0/1.0", "1.0.0>1.1.0")]
    [InlineData("initial development", "0.1.0/1.0 1.0.0/1.0", "0.1.0>1.0.0")]
    [InlineData("prereleases", "1.0.0-rc.1/1.0 1.0.0/1.0 1.1.0-beta.1/1.0", "")]
    public void OnlyTheNewestReleaseOfAMajorLineIsNotSuperseded(string name, string installed, string expected)
    {
        var superseded = PluginUpdatePolicy.SupersededReleases([.. Plugins(installed), Plugin("0.1.0", system: "chess")]);

        AssertReplaced(name, expected, superseded);
    }

    [Theory]
    [InlineData("the newest runs", "1.0.0/1.1 1.1.0/1.2", "1.2", "1.1.0")]
    [InlineData("an older one runs", "1.0.0/1.1 1.1.0/1.1 1.2.0/1.2", "1.1", "1.1.0")]
    [InlineData("a newer prerelease runs", "1.0.0/1.1 1.1.0-beta.1/1.1", "1.1", "1.0.0")]
    [InlineData("every major line on its own", "1.0.0/1.1 1.1.0/1.2 2.0.0/1.1", "1.1", "1.0.0 2.0.0")]
    [InlineData("none runs", "1.0.0/1.2", "1.1", "")]
    public void FindsTheHighestReleaseThatAClientRuns(string name, string installed, string api, string expected)
    {
        var client = new PluginCompatibility([ApiVersion.From(api)]);
        RulePlugin[] plugins = [.. Plugins(installed), Plugin("3.0.0", system: "chess")];

        var highest = plugins
            .Where(plugin => plugin.Manifest.SystemId != plugins[^1].Manifest.SystemId)
            .Where(plugin => PluginUpdatePolicy.IsHighestReleaseFor(client, plugin, plugins))
            .Select(plugin => plugin.Manifest.Version.Value);

        Assert.True(expected == string.Join(' ', highest), name);
    }

    [Theory]
    [InlineData("a release after a prerelease", "1.0.0-rc.1/1.0 1.0.0/1.0", "1.0.0", "1.0.0-rc.1>1.0.0")]
    [InlineData("a prerelease after a prerelease", "1.0.0-rc.1/1.0 1.0.0-rc.2/1.0", "1.0.0-rc.2", "1.0.0-rc.1>1.0.0-rc.2")]
    [InlineData("a newer API", "1.0.0-rc.1/1.0 1.0.0/1.1", "1.0.0", "")]
    [InlineData("releases", "1.0.0/1.0 1.1.0/1.0", "1.1.0", "")]
    [InlineData("another major line", "1.1.0-rc.1/1.0 2.0.0/1.0", "2.0.0", "")]
    [InlineData("a lower version installed later", "1.2.0-rc.1/1.0 1.1.0/1.0", "1.1.0", "")]
    public void APrereleaseIsSupersededByAVersionThatNeedsNoNewerApi(
        string name, string installed, string by, string expected)
    {
        var plugins = Plugins(installed);

        var superseded = PluginUpdatePolicy.SupersededPrereleases(
            [.. plugins, Plugin("0.1.0-rc.1", system: "chess")], plugins.Single(plugin => plugin.Manifest.Version.Value == by));

        AssertReplaced(name, expected, superseded);
    }

    private static RulePlugin[] Plugins(string installed) =>
        [.. installed.Split(' ').Select(plugin => plugin.Split('/')).Select(parts => Plugin(parts[0], parts[1]))];

    private static void AssertReplaced(string name, string expected, IEnumerable<RulePluginReplacement> superseded)
    {
        var actual = string.Join(
            ' ', superseded.Select(item => $"{item.Plugin.Manifest.Version.Value}>{item.By.Manifest.Version.Value}"));
        Assert.True(expected == actual, $"{name}: {actual}");
    }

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
