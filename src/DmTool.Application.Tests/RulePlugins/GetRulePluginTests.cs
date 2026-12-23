using DmTool.Application.RulePlugins.Queries.GetRulePlugin;
using DmTool.Domain.RulePlugins;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.RulePlugins;

public sealed class GetRulePluginTests
{
    private readonly HandlerContext _context = new();

    public GetRulePluginTests()
    {
        _context.RulePlugins.Seed(Plugin("1.1.0", api: "1.1"));
        _context.RulePlugins.Seed(Plugin("1.2.0", api: "1.2"));
        _context.RulePlugins.Seed(Plugin("2.0.0", api: "1.0"));
    }

    [Theory]
    [InlineData("1.1.0", null, "1.1.0")]
    [InlineData("1.0.0", null, "1.2.0")]
    [InlineData("1.0.0", "1.2", "1.2.0")]
    [InlineData("1.0.0", "1.1", "1.1.0")]
    [InlineData("1.0.0", "1.0", "1.2.0")]
    [InlineData("1.0.1", null, null)]
    [InlineData("latest", null, null)]
    public async Task AnswersADeletedVersionWithTheCurrentOneOfItsMajorLine(string version, string? client, string? expected)
    {
        await RemoveAsync("1.0.0", by: "1.1.0");

        Assert.Equal(expected, await VersionFor(version, client));
    }

    [Fact]
    public async Task KnowsNothingWhenTheMajorLineIsGone()
    {
        await RemoveAsync("3.0.0", by: "3.1.0");

        Assert.Null(await VersionFor("3.0.0", client: null));
    }

    private Task RemoveAsync(string version, string by) =>
        _context.RulePlugins.RemoveAsync(
            RemovedRulePlugin.From(new RulePluginReplacement(Plugin(version), Plugin(by)), _context.Clock.GetCurrentInstant()),
            TestContext.Current.CancellationToken);

    private async Task<string?> VersionFor(string version, string? client)
    {
        var compatibility = client is null ? null : new PluginCompatibility([ApiVersion.From(client)]);
        var plugin = await new GetRulePluginQueryHandler(_context.RulePlugins)
            .Handle(new GetRulePluginQuery("dnd-2024", version, compatibility), TestContext.Current.CancellationToken);
        return plugin?.Version;
    }
}
