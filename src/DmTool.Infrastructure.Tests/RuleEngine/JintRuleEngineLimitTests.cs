using System.Text.Json;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Infrastructure.RuleEngine;

namespace DmTool.Infrastructure.Tests.RuleEngine;

public sealed class JintRuleEngineLimitTests
{
    private static readonly JsonElement Character = JsonDocument.Parse("{}").RootElement;

    private readonly JintRuleEngine _engine = new(new RuleEngineOptions
    {
        Timeout = TimeSpan.FromSeconds(1),
        MaxStatements = int.MaxValue,
        MemoryLimitBytes = 16 * 1024 * 1024,
        MaxRecursionDepth = 128,
    });

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Theory]
    [InlineData("infinite-loop", RuleEngineFailure.Timeout, "1000 ms")]
    [InlineData("memory-bomb", RuleEngineFailure.MemoryLimit, "16 MB")]
    [InlineData("deep-recursion", RuleEngineFailure.RecursionLimit, "128 calls")]
    public async Task StopsAHostilePluginWithAClearMessage(string fixture, RuleEngineFailure failure, string limit)
    {
        var name = new Dictionary<string, string> { ["en"] = "Hostile", ["de"] = "Feindlich" };
        var plugin = SystemApiFiles.Hostile(fixture) with { Version = "1.2.3", Name = name };

        var exception = await Assert.ThrowsAsync<RuleEngineException>(() => DeriveAsync(_engine, plugin));

        Assert.Equal(failure, exception.Failure);
        Assert.Equal(($"hostile-{fixture}", "1.2.3"), (exception.PluginId, exception.PluginVersion));
        Assert.Equal(name, exception.PluginName);
        Assert.Contains($"hostile-{fixture}", exception.Message, StringComparison.Ordinal);
        Assert.Contains(PluginOperation.DeriveStats, exception.Message, StringComparison.Ordinal);
        Assert.Contains(limit, exception.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task StopsAnEndlessLoopByTheStatementLimitToo()
    {
        var strict = new JintRuleEngine(new RuleEngineOptions { MaxStatements = 10_000 });

        var exception = await Assert.ThrowsAsync<RuleEngineException>(() => DeriveAsync(strict, SystemApiFiles.Hostile("infinite-loop")));

        Assert.Equal(RuleEngineFailure.Timeout, exception.Failure);
        Assert.Contains("10000 statements", exception.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task ReportsAResultThatIsNestedTooDeeplyAsAScriptError()
    {
        var plugin = new RulePluginScript(
            "nested",
            "1.2.3",
            "1.0",
            """
            definePlugin({
              deriveStats: function () {
                var nested = {};
                for (var level = 0; level < 100; level++) { nested = { inner: nested }; }
                return { values: nested };
              },
              resolveRoll: function () { return null; },
            });
            """);

        var exception = await Assert.ThrowsAsync<RuleEngineException>(() => DeriveAsync(_engine, plugin));

        Assert.Equal(RuleEngineFailure.ScriptError, exception.Failure);
        Assert.Equal(("nested", "1.2.3"), (exception.PluginId, exception.PluginVersion));
        Assert.Contains("nested too deeply", exception.Reason, StringComparison.Ordinal);
    }

    [Fact]
    public async Task KeepsWorkingAfterAHostilePlugin()
    {
        await Assert.ThrowsAsync<RuleEngineException>(() => DeriveAsync(_engine, SystemApiFiles.Hostile("infinite-loop")));

        var bundle = SystemApiFiles.Dnd2024;
        var testCase = bundle.Cases.First(candidate => candidate.Operation == PluginOperation.DeriveStats && candidate.Expected is not null);
        var stats = await _engine.InvokeAsync(
            bundle.Script, bundle.Entries, testCase.Operation, testCase.Input, testCase.Seed, "en", Token);

        Assert.True(JsonElement.DeepEquals(testCase.Expected!.Value, stats));
    }

    [Fact]
    public async Task HonoursCancellation()
    {
        using var cancellation = CancellationTokenSource.CreateLinkedTokenSource(Token);
        cancellation.CancelAfter(TimeSpan.FromMilliseconds(50));
        var patient = new JintRuleEngine(new RuleEngineOptions { Timeout = TimeSpan.FromSeconds(30), MaxStatements = int.MaxValue });

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => patient.InvokeAsync(
            SystemApiFiles.Hostile("infinite-loop"), SystemApiFiles.NoEntries, PluginOperation.DeriveStats, Character, 0, "en",
            cancellation.Token));
    }

    private static Task<JsonElement> DeriveAsync(JintRuleEngine engine, RulePluginScript plugin) =>
        engine.InvokeAsync(plugin, SystemApiFiles.NoEntries, PluginOperation.DeriveStats, Character, 0, "en", Token);
}
