using System.Text.Json;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Infrastructure.RuleEngine;

namespace DmTool.Infrastructure.Tests.RuleEngine;

public sealed class JintRuleEngineLimitTests
{
    private static readonly JsonElement Character = JsonDocument.Parse("{}").RootElement;

    private readonly JintRuleEngine engine = new(new RuleEngineOptions
    {
        Timeout = TimeSpan.FromSeconds(1),
        MaxStatements = int.MaxValue,
        MemoryLimitBytes = 16 * 1024 * 1024,
        MaxRecursionDepth = 128,
    });

    [Theory]
    [InlineData("infinite-loop", RuleEngineFailure.Timeout, "1000 ms")]
    [InlineData("memory-bomb", RuleEngineFailure.MemoryLimit, "16 MB")]
    [InlineData("deep-recursion", RuleEngineFailure.RecursionLimit, "128 calls")]
    public async Task StopsAHostilePluginWithAClearMessage(string fixture, RuleEngineFailure failure, string limit)
    {
        var plugin = SystemApiFiles.Hostile(fixture);

        var exception = await Assert.ThrowsAsync<RuleEngineException>(() =>
            engine.DeriveStatsAsync(plugin, SystemApiFiles.Entries, Character, TestContext.Current.CancellationToken));

        Assert.Equal(failure, exception.Failure);
        Assert.Contains($"hostile-{fixture}", exception.Message, StringComparison.Ordinal);
        Assert.Contains("deriveStats", exception.Message, StringComparison.Ordinal);
        Assert.Contains(limit, exception.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task StopsAnEndlessLoopByTheStatementLimitToo()
    {
        var strict = new JintRuleEngine(new RuleEngineOptions { MaxStatements = 10_000 });

        var exception = await Assert.ThrowsAsync<RuleEngineException>(() => strict.DeriveStatsAsync(
            SystemApiFiles.Hostile("infinite-loop"), SystemApiFiles.Entries, Character, TestContext.Current.CancellationToken));

        Assert.Equal(RuleEngineFailure.Timeout, exception.Failure);
        Assert.Contains("10000 statements", exception.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task KeepsWorkingAfterAHostilePlugin()
    {
        var ct = TestContext.Current.CancellationToken;
        await Assert.ThrowsAsync<RuleEngineException>(() =>
            engine.DeriveStatsAsync(SystemApiFiles.Hostile("infinite-loop"), SystemApiFiles.Entries, Character, ct));

        var character = JsonDocument.Parse(
            """{"classId":"dnd-2024:class:wizard","level":1,"abilities":{"str":8,"dex":14,"con":12,"int":16,"wis":13,"cha":10}}""").RootElement;
        var stats = await engine.DeriveStatsAsync(SystemApiFiles.Dnd2024, SystemApiFiles.Entries, character, ct);

        Assert.Equal(7, stats.GetProperty("hitPoints").GetProperty("max").GetInt32());
    }

    [Fact]
    public async Task ReportsAScriptErrorOfThePlugin()
    {
        var exception = await Assert.ThrowsAsync<RuleEngineException>(() => engine.DeriveStatsAsync(
            SystemApiFiles.Dnd2024, SystemApiFiles.Entries, JsonDocument.Parse("""{"classId":"nope"}""").RootElement,
            TestContext.Current.CancellationToken));

        Assert.Equal(RuleEngineFailure.ScriptError, exception.Failure);
        Assert.Contains("Unknown entry nope", exception.Message, StringComparison.Ordinal);
    }
}
