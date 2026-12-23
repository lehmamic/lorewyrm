using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;
using DmTool.Testing;

namespace DmTool.Domain.Tests.Characters;

public sealed class CharacterCalculationTests
{
    private static readonly PluginVersion Plugin = PluginVersion.From("1.0.0");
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

        Assert.Equal(isOutdated, calculation.IsOutdated(PluginVersion.From(plugin), Installed(pack)));
    }

    [Fact]
    public void APackItDidNotUseDoesNotMatter()
    {
        var installed = new Dictionary<ContentPackId, string> { [Core] = "1.1.0", [Other] = "9.0.0" };

        Assert.False(Calculation(new Dictionary<ContentPackId, string> { [Core] = "1.1.0" }).IsOutdated(Plugin, installed));
        Assert.False(Calculation(new Dictionary<ContentPackId, string>()).IsOutdated(Plugin, installed));
    }

    [Fact]
    public void WithoutPackVersionsItIsOutdated() =>
        Assert.True(Calculation(null).IsOutdated(Plugin, Installed("1.1.0")));

    [Fact]
    public void AUsedPackThatWasNotInstalledIsOutdatedOnceItIs()
    {
        var calculation = Calculation(
            new Dictionary<ContentPackId, string> { [Core] = CharacterCalculation.MissingPackVersion });

        Assert.False(calculation.IsOutdated(Plugin, Installed(null)));
        Assert.True(calculation.IsOutdated(Plugin, Installed("1.0.0")));
    }

    private static CharacterCalculation Calculation(Dictionary<ContentPackId, string>? packs) =>
        new(Plugin.Value, WorldFactory.CreatedAt, "{}", new Dictionary<string, string>(), packs);

    private static Dictionary<ContentPackId, string> Installed(string? core) =>
        core is null ? [] : new Dictionary<ContentPackId, string> { [Core] = core };
}
