using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using static DmTool.Domain.Tests.RulePlugins.RulePluginFactory;

namespace DmTool.Domain.Tests.RulePlugins;

public sealed class InstalledRuleSystemsTests
{
    private static readonly RuleSystemId Chess = RuleSystemId.From("chess");
    private static readonly RuleSystemId Mausritter = RuleSystemId.From("mausritter");

    [Fact]
    public void WithoutPluginsTheSystemsAreTheCatalog() =>
        Assert.Equal(RuleSystemCatalog.All, Systems([]).All);

    [Fact]
    public void AReleaseActivatesASystemOutsideTheCatalog()
    {
        var systems = Systems([Plugin("1.0.0", system: "go"), Plugin("1.0.0", system: "chess", name: "Chess")]);

        var chess = systems.Get(Chess);
        Assert.Equal(("Chess", RuleSystemStatus.Active), (chess.Name, chess.Status));
        Assert.Empty(chess.OfficialSettings);
        Assert.Equal(
            [.. RuleSystemCatalog.All.Select(system => system.Id.Value), "chess", "go"],
            systems.All.Select(system => system.Id.Value));
    }

    [Fact]
    public void AReleaseActivatesAPlannedSystemThatKeepsItsSettings()
    {
        var systems = Systems([Plugin("1.0.0", system: "mausritter", name: "Mausritter 2")]);

        var system = systems.Get(Mausritter);
        Assert.Equal(("Mausritter 2", RuleSystemStatus.Active), (system.Name, system.Status));
        Assert.Equal(["The Mouse Kingdoms"], system.OfficialSettings);
        Assert.Equal(RuleSystemCatalog.All.Count, systems.All.Count);
    }

    [Fact]
    public void APrereleaseActivatesNothing()
    {
        var systems = Systems(
            [Plugin("1.0.0-beta.1", system: "chess", name: "Chess"), Plugin("1.0.0-beta.1", system: "mausritter", name: "Beta")]);

        Assert.Equal(RuleSystemCatalog.All.Select(system => system.Id), systems.All.Select(system => system.Id));
        Assert.Equal(("Mausritter", RuleSystemStatus.Planned), (systems.Get(Mausritter).Name, systems.Get(Mausritter).Status));
        Assert.Throws<DomainException>(() => systems.Get(Chess));
        Assert.Equal(("Chess", RuleSystemStatus.Planned), (systems.Describe(Chess).Name, systems.Describe(Chess).Status));
    }

    [Fact]
    public void TheHighestReleaseOverAllMajorsNamesTheSystem()
    {
        var systems = Systems(
        [
            Plugin("2.0.0", system: "chess", name: "Second"),
            Plugin("1.10.0", system: "chess", name: "First"),
            Plugin("3.0.0-rc.1", system: "chess", name: "Third"),
        ]);

        Assert.Equal("Second", systems.Get(Chess).Name);
    }

    [Fact]
    public void DescribesAnUnknownSystemByItsId()
    {
        var system = Systems([]).Describe(Chess);

        Assert.Equal(("chess", RuleSystemStatus.Planned), (system.Name, system.Status));
        Assert.Empty(system.OfficialSettings);
    }

    [Fact]
    public void AcceptsContentForTheCatalogAndForAnyInstalledPlugin()
    {
        var systems = Systems([Plugin("1.0.0-beta.1", system: "chess")]);

        Assert.True(systems.AcceptsContent(Mausritter));
        Assert.True(systems.AcceptsContent(Chess));
        Assert.False(systems.AcceptsContent(RuleSystemId.From("go")));
    }

    [Fact]
    public void NamesASystemInTheRequestedLanguageOrInEnglish()
    {
        var systems = Systems([Plugin("1.0.0", system: "chess", name: "Chess", germanName: "Schach")]);

        Assert.Equal("Schach", systems.NameIn(Chess, "de-CH"));
        Assert.Equal("Chess", systems.NameIn(Chess, "fr"));
    }

    [Fact]
    public void APrereleaseActivatesASystemWhenPrereleasesArePreferred()
    {
        var systems = new InstalledRuleSystems(
            [Plugin("1.0.0-dev.1", system: "chess", name: "Chess")], new PluginUpdatePolicy(PreferPrereleases: true));

        Assert.Equal(("Chess", RuleSystemStatus.Active), (systems.Get(Chess).Name, systems.Get(Chess).Status));
        Assert.Contains(systems.All, system => system.Id == Chess);
    }

    private static InstalledRuleSystems Systems(IEnumerable<RulePlugin> installed) =>
        new(installed, new PluginUpdatePolicy(PreferPrereleases: false));
}
