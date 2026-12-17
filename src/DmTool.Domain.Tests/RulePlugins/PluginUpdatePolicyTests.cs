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
}
