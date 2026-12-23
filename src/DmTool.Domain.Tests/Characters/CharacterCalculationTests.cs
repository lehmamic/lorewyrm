using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;
using DmTool.Testing;
using NodaTime;
using static DmTool.Domain.Tests.RulePlugins.RulePluginFactory;

namespace DmTool.Domain.Tests.Characters;

public sealed class CharacterCalculationTests
{
    private static readonly RulePlugin Installation = Plugin("1.0.0");
    private static readonly ContentPackId Core = ContentPackId.From("dnd-2024-core");
    private static readonly ContentPackId Other = ContentPackId.From("dnd-2024-other");

    [Theory]
    [InlineData("1.0.0", "1.1.0", false)]
    [InlineData("1.0.1", "1.1.0", true)]
    [InlineData("1.0.0", "1.2.0", true)]
    [InlineData("1.0.0", "1.0.0", true)]
    [InlineData("1.0.0", null, true)]
    public void AnotherVersionOfThePluginOrAUsedPackMakesItOutdated(string plugin, string? pack, bool isOutdated)
    {
        var calculation = Calculation(new Dictionary<ContentPackId, string> { [Core] = "1.1.0" });

        Assert.Equal(isOutdated, calculation.IsOutdated(Plugin(plugin), Installed(pack)));
    }

    [Fact]
    public void APackItDidNotUseDoesNotMatter()
    {
        ContentPack[] installed = [.. Installed("1.1.0"), ContentPackFactory.Pack("9.0.0", Other.Value)];

        Assert.False(Calculation(new Dictionary<ContentPackId, string> { [Core] = "1.1.0" }).IsOutdated(Installation, installed));
        Assert.False(Calculation(new Dictionary<ContentPackId, string>()).IsOutdated(Installation, installed));
    }

    [Fact]
    public void RetiringAndRestoringAPackOfTheSystemMakesItOutdated()
    {
        var calculation = Calculation([]);
        var later = calculation.CalculatedAt + Duration.FromMinutes(1);
        var retired = ContentPackFactory.Pack("9.0.0", Other.Value).Retire(later);

        Assert.True(calculation.IsOutdated(Installation, [retired]));
        Assert.True(calculation.IsOutdated(Installation, [retired.Restore(later)]));
        Assert.False((calculation with { CalculatedAt = later }).IsOutdated(Installation, [retired]));
        Assert.True((calculation with { CalculatedAt = later }).IsOutdated(Installation, [retired.Restore(later + Duration.FromMinutes(1))]));
    }

    [Fact]
    public void WithoutPackVersionsItIsOutdated() =>
        Assert.True(Calculation(null).IsOutdated(Installation, Installed("1.1.0")));

    [Fact]
    public void AUsedPackThatWasNotInstalledIsOutdatedOnceItIs()
    {
        var calculation = Calculation(
            new Dictionary<ContentPackId, string> { [Core] = CharacterCalculation.MissingPackVersion });

        Assert.False(calculation.IsOutdated(Installation, Installed(null)));
        Assert.True(calculation.IsOutdated(Installation, Installed("1.0.0")));
    }

    [Theory]
    [InlineData("1.1.0-dev.1", 1, true)]
    [InlineData("1.1.0-dev.1", -1, false)]
    [InlineData("1.1.0-beta.1", 1, false)]
    [InlineData("1.1.0", 1, false)]
    public void AnOverwrittenDevelopmentVersionMakesItOutdated(string version, int installedMinutesLater, bool isOutdated)
    {
        var calculation = Calculation([]) with { PluginVersion = version };
        var plugin = Plugin(version, installedAt: calculation.CalculatedAt + Duration.FromMinutes(installedMinutesLater));

        Assert.Equal(isOutdated, calculation.IsOutdated(plugin, Installed(null)));
    }

    [Theory]
    [InlineData("1.1.0-dev.1", 1, true)]
    [InlineData("1.1.0-dev.1", -1, false)]
    [InlineData("1.1.0-beta.1", 1, false)]
    [InlineData("1.1.0", 1, false)]
    public void AnOverwrittenDevelopmentPackMakesItOutdated(string version, int importedMinutesLater, bool isOutdated)
    {
        var calculation = Calculation(new Dictionary<ContentPackId, string> { [Core] = version });
        var importedAt = calculation.CalculatedAt + Duration.FromMinutes(importedMinutesLater);

        Assert.Equal(isOutdated, calculation.IsOutdated(Installation, Installed(version, importedAt)));
    }

    [Fact]
    public void AnOverwrittenDevelopmentPackItDidNotUseDoesNotMatter()
    {
        var calculation = Calculation(new Dictionary<ContentPackId, string> { [Core] = "1.1.0" });
        var other = ContentPackFactory.Pack("1.1.0-dev.1", Other.Value, calculation.CalculatedAt + Duration.FromMinutes(1));

        Assert.False(calculation.IsOutdated(Installation, [.. Installed("1.1.0"), other]));
    }

    private static CharacterCalculation Calculation(Dictionary<ContentPackId, string>? packs) =>
        new(Installation.Manifest.Version.Value, WorldFactory.CreatedAt, "{}", new Dictionary<string, string>(), packs, UsedEntries: new Dictionary<CompendiumEntryId, ContentPackId>());

    private static ContentPack[] Installed(string? core, Instant? importedAt = null) =>
        core is null ? [] : [ContentPackFactory.Pack(core, Core.Value, importedAt)];
}
