using DmTool.Application.Cleanup.Queries.ListRulePluginVersions;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.Cleanup;

public sealed class ListRulePluginVersionsTests
{
    private readonly CleanupScenario _scenario = new();

    [Fact]
    public async Task ListsEveryVersionWithWhatItsManifestSays()
    {
        var listed = await _scenario.ListPluginsAsync();

        var newest = listed[0];
        Assert.Equal(
            ("dnd-2024", "1.1.0", "1.0", "proprietary", true),
            (newest.SystemId, newest.Version, newest.Api, newest.License, newest.IsActive));
        Assert.Equal(["en", "de"], newest.Languages);
        Assert.Equal([true, false], listed.Select(version => version.IsActive));
    }

    [Theory]
    [InlineData(false, "1.1.0")]
    [InlineData(true, "2.0.0-rc.1")]
    public async Task APrereleaseAppliesOnlyWhenTheServerPrefersThem(bool preferPrereleases, string active)
    {
        _scenario.Context.Has(Plugin("2.0.0-rc.1"));
        _scenario.Context.Updates = new(preferPrereleases);

        var listed = await _scenario.ListPluginsAsync();

        Assert.Equal(active, Assert.Single(listed, version => version.IsActive).Version);
    }

    [Fact]
    public async Task KeepsTheNewestVersionFirstWhenItHasAnotherName()
    {
        _scenario.Context.Has(PluginOf("chess", "1.0.0", name: "Chess"));
        _scenario.Context.Has(PluginOf("chess", "2.0.0", name: "Royal chess"));

        var listed = await _scenario.ListPluginsAsync();

        Assert.Equal(["2.0.0", "1.0.0"], listed.Where(version => version.SystemId == "chess").Select(version => version.Version));
    }
}
