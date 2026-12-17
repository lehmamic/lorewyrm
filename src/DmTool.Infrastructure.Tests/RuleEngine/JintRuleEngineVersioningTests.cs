using System.Text.Json;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Infrastructure.RuleEngine;

namespace DmTool.Infrastructure.Tests.RuleEngine;

public sealed class JintRuleEngineVersioningTests
{
    private readonly JintRuleEngine engine = new(new RuleEngineOptions());

    [Fact]
    public async Task RunsAV1AndAV2PluginSideBySide()
    {
        var ct = TestContext.Current.CancellationToken;
        var attack = JsonDocument.Parse(
            """
            {"kind":"attack","ability":"str","proficient":true,"bonus":0,"targetArmorClass":10,"advantage":"none",
             "character":{"classId":"dnd-2024:class:fighter","level":1,"abilities":{"str":16,"dex":10,"con":10,"int":10,"wis":10,"cha":10}}}
            """).RootElement;
        var pool = JsonDocument.Parse("""{"kind":"pool","dice":3,"target":10}""").RootElement;

        var v1 = await engine.ResolveRollAsync(SystemApiFiles.Dnd2024, SystemApiFiles.Entries, attack, 7, ct);
        var v2 = await engine.ResolveRollAsync(SystemApiFiles.V2Demo, SystemApiFiles.Entries, pool, 7, ct);
        var v1Again = await engine.ResolveRollAsync(SystemApiFiles.Dnd2024, SystemApiFiles.Entries, attack, 7, ct);

        Assert.Equal("attack", v1.GetProperty("kind").GetString());
        Assert.Equal("pool", v2.GetProperty("kind").GetString());
        Assert.True(v1.TryGetProperty("outcome", out _));
        Assert.False(v1.TryGetProperty("success", out _));
        Assert.True(JsonElement.DeepEquals(v1, v1Again));
    }

    [Fact]
    public async Task RefusesAnUnknownApiMajor()
    {
        var future = SystemApiFiles.V2Demo with { ApiVersion = "9.0" };

        var exception = await Assert.ThrowsAsync<RuleEngineException>(() => engine.DeriveStatsAsync(
            future, SystemApiFiles.Entries, JsonDocument.Parse("{}").RootElement, TestContext.Current.CancellationToken));

        Assert.Equal(RuleEngineFailure.UnsupportedApi, exception.Failure);
        Assert.Contains("9.0", exception.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task RefusesANonNumericApiVersion()
    {
        var beta = SystemApiFiles.V2Demo with { ApiVersion = "beta" };

        var exception = await Assert.ThrowsAsync<RuleEngineException>(() => engine.DeriveStatsAsync(
            beta, SystemApiFiles.Entries, JsonDocument.Parse("{}").RootElement, TestContext.Current.CancellationToken));

        Assert.Equal(RuleEngineFailure.UnsupportedApi, exception.Failure);
        Assert.Contains("beta", exception.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task ReportsAnOperationWithoutResultAsScriptError()
    {
        var silent = new RulePlugin("silent", "0.0.0", "2.0", "definePlugin({ deriveStats() {}, resolveRoll() {} });");

        var exception = await Assert.ThrowsAsync<RuleEngineException>(() => engine.DeriveStatsAsync(
            silent, SystemApiFiles.Entries, JsonDocument.Parse("{}").RootElement, TestContext.Current.CancellationToken));

        Assert.Equal(RuleEngineFailure.ScriptError, exception.Failure);
        Assert.Contains("returned no result", exception.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task RunsTheNewSourceWhenAPluginChangesWithoutANewVersion()
    {
        var ct = TestContext.Current.CancellationToken;
        var input = JsonDocument.Parse("{}").RootElement;
        var first = new RulePlugin("edited", "1.0.0", "2.0", "definePlugin({ deriveStats() { return { edit: 1 }; } });");
        var second = first with { Source = "definePlugin({ deriveStats() { return { edit: 2 }; } });" };

        var before = await engine.DeriveStatsAsync(first, SystemApiFiles.Entries, input, ct);
        var after = await engine.DeriveStatsAsync(second, SystemApiFiles.Entries, input, ct);

        Assert.Equal(1, before.GetProperty("edit").GetInt32());
        Assert.Equal(2, after.GetProperty("edit").GetInt32());
    }
}
