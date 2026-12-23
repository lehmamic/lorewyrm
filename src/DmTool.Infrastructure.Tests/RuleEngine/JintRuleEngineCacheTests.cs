using System.Text.Json;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Infrastructure.RuleEngine;

namespace DmTool.Infrastructure.Tests.RuleEngine;

public sealed class JintRuleEngineCacheTests
{
    private static readonly JsonElement Empty = JsonDocument.Parse("{}").RootElement;

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task EvictsTheLeastRecentlyUsedPreparedPlugin()
    {
        var engine = new JintRuleEngine(new RuleEngineOptions { MaxPreparedPlugins = 2 });
        var (a, b, c) = (Plugin("a"), Plugin("b"), Plugin("c"));

        await DeriveAsync(engine, a);
        await DeriveAsync(engine, b);
        await DeriveAsync(engine, a);
        await DeriveAsync(engine, c);

        Assert.Equal(2, engine.PreparedPluginCount);
        Assert.True(engine.IsPrepared(a));
        Assert.False(engine.IsPrepared(b));
        Assert.True(engine.IsPrepared(c));
        Assert.Equal(1, (await DeriveAsync(engine, b)).GetProperty("values").GetProperty("b").GetInt32());
    }

    [Fact]
    public async Task WarmsUpPluginsWithoutAnInput()
    {
        var engine = new JintRuleEngine(new RuleEngineOptions());

        await engine.WarmUpAsync([SystemApiFiles.Dnd2024.Script, Plugin("warm")], Token);

        Assert.True(engine.IsPrepared(SystemApiFiles.Dnd2024.Script));
        Assert.True(engine.IsPrepared(Plugin("warm")));
    }

    [Fact]
    public async Task WarmUpReportsABrokenPlugin()
    {
        var engine = new JintRuleEngine(new RuleEngineOptions());
        var broken = new RulePluginScript("broken", "1.0.0", "1.0", "definePlugin({ deriveStats: 1 });");

        var exception = await Assert.ThrowsAsync<RuleEngineException>(() => engine.WarmUpAsync([broken], Token));

        Assert.Equal("broken", exception.PluginId);
        Assert.Equal(RuleEngineFailure.ScriptError, exception.Failure);
    }

    [Theory]
    [InlineData("migrating", PluginOperation.Migrate, true)]
    [InlineData("migrating", PluginOperation.MigrateStatblock, true)]
    [InlineData("mausritter", PluginOperation.MigrateStatblock, false)]
    [InlineData("v2-demo", PluginOperation.MigrateStatblock, false)]
    public async Task KnowsWhichOptionalHooksAPluginHas(string id, string hook, bool expected)
    {
        var engine = new JintRuleEngine(SystemApiFiles.WithTestShims(new RuleEngineOptions()));

        Assert.Equal(expected, await engine.HasHookAsync(SystemApiFiles.Bundle(id).Script, hook, Token));
        Assert.Equal(expected, await engine.HasHookAsync(SystemApiFiles.Bundle(id).Script, hook, Token));
    }

    private static RulePluginScript Plugin(string key) =>
        new(key, "1.0.0", "1.0", $$"""definePlugin({ deriveStats() { return { values: { {{key}}: 1 } }; }, resolveRoll() { return null; } });""");

    private static Task<JsonElement> DeriveAsync(JintRuleEngine engine, RulePluginScript plugin) =>
        engine.InvokeAsync(plugin, SystemApiFiles.NoEntries, PluginOperation.DeriveStats, Empty, 0, "en", Token);
}
