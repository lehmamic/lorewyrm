using DmTool.Domain.RulePlugins;
using NodaTime;
using static DmTool.Domain.Tests.RulePlugins.RulePluginFactory;

namespace DmTool.Domain.Tests.RulePlugins;

public sealed class RemovedRulePluginTests
{
    private static readonly Instant Now = Instant.FromUtc(2026, 12, 23, 12, 0);

    [Fact]
    public void KeepsNumberAndChecksum()
    {
        var plugin = Plugin("1.0.0");

        var removed = RemovedRulePlugin.From(new RulePluginReplacement(plugin, Plugin("1.1.0")), [], Now);

        Assert.Equal((plugin.Id, plugin.ContentHash), (removed.Id, removed.ContentHash));
        Assert.Equal((RulePluginId.From("dnd-2024@1.1.0"), Now), (removed.ReplacedBy, removed.RemovedAt));
        Assert.True(removed.HasSameContent(plugin.ManifestJson, plugin.Script, plugin.Pack));
        Assert.False(removed.HasSameContent(plugin.ManifestJson, plugin.Script + " ", plugin.Pack));
    }

    [Fact]
    public void ACleanedUpVersionHasNoReplacement()
    {
        var plugin = Plugin("1.0.0");

        var removed = RemovedRulePlugin.CleanedUp(plugin, [], Now);

        Assert.Equal((plugin.Id, plugin.ContentHash, null, Now), (removed.Id, removed.ContentHash, removed.ReplacedBy, removed.RemovedAt));
    }

    [Fact]
    public void IsNotReplacedByItself()
    {
        var plugin = Plugin("1.0.0");

        Assert.Throws<DomainException>(() => RemovedRulePlugin.From(new RulePluginReplacement(plugin, plugin), [], Now));
    }
}
