using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using NodaTime;
using static DmTool.Domain.Tests.RulePlugins.RulePluginFactory;

namespace DmTool.Domain.Tests.RulePlugins;

public sealed class RulePluginTests
{
    [Fact]
    public void IsIdentifiedBySystemAndVersion() =>
        Assert.Equal(RulePluginId.From("dnd-2024@1.2.0"), Plugin("1.2.0").Id);

    [Fact]
    public void HashesItsContent()
    {
        Assert.Equal(Plugin("1.0.0").ContentHash, Plugin("1.0.0").ContentHash);
        Assert.NotEqual(Plugin("1.0.0").ContentHash, Plugin("1.0.0", script: "definePlugin({ x: 1 });").ContentHash);
    }

    [Fact]
    public void AnInstalledVersionKeepsItsContent()
    {
        var plugin = Plugin("1.0.0");

        plugin.EnsureSameContent(plugin.ManifestJson, plugin.Script, plugin.Pack);
        Assert.Throws<DomainException>(() =>
            plugin.EnsureSameContent(plugin.ManifestJson, plugin.Script + " ", plugin.Pack));
    }

    [Fact]
    public void NeedsAScript() =>
        Assert.Throws<DomainException>(() => Plugin("1.0.0", script: " "));

    [Fact]
    public void RejectsAnIdThatDoesNotMatchTheManifest()
    {
        var plugin = Plugin("1.0.0");

        Assert.Throws<DomainException>(() => new RulePlugin(
            RulePluginId.From("dnd-2024@9.9.9"), plugin.Manifest, plugin.ManifestJson, plugin.Script, plugin.Pack,
            plugin.ContentHash, plugin.InstalledAt));
    }

    [Theory]
    [InlineData("en")]
    [InlineData("de")]
    public void ManifestNeedsEnglishAndGerman(string missing) =>
        Assert.Throws<DomainException>(() => PluginManifest.Create(
            RuleSystemCatalog.DnD2024,
            PluginVersion.From("1.0.0"),
            ApiVersion.From("1.0"),
            new Dictionary<string, string> { ["en"] = "Test" },
            [.. new[] { "en", "de" }.Where(language => language != missing)],
            "MIT"));

    [Fact]
    public void ManifestNeedsAnEnglishName() =>
        Assert.Throws<DomainException>(() => PluginManifest.Create(
            RuleSystemCatalog.DnD2024,
            PluginVersion.From("1.0.0"),
            ApiVersion.From("1.0"),
            new Dictionary<string, string> { ["de"] = "Test" },
            ["en", "de"],
            "MIT"));

    [Fact]
    public void KeepsTheInstallTime() =>
        Assert.Equal(Instant.FromUtc(2026, 12, 17, 12, 0), Plugin("1.0.0").InstalledAt);
}
