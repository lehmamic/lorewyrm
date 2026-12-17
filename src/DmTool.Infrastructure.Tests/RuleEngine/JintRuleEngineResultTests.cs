using System.Text.Json;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Infrastructure.RuleEngine;

namespace DmTool.Infrastructure.Tests.RuleEngine;

public sealed class JintRuleEngineResultTests
{
    private static readonly JsonElement Empty = JsonDocument.Parse("{}").RootElement;

    private readonly JintRuleEngine _engine = new(new RuleEngineOptions());

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task RefusesANonIntegerNumberInAResult()
    {
        var plugin = Plugin("return { values: { str: 16, half: 7.5 } };");

        var exception = await Assert.ThrowsAsync<RuleEngineException>(() => DeriveAsync(plugin));

        Assert.Equal(RuleEngineFailure.ScriptError, exception.Failure);
        Assert.StartsWith("NON_INTEGER_RESULT: deriveStats.values.half", exception.Reason, StringComparison.Ordinal);
    }

    [Fact]
    public async Task AcceptsRoundedNumbers()
    {
        var result = await DeriveAsync(Plugin("return { values: { half: Math.floor(15 / 2) } };"));

        Assert.Equal(7, result.GetProperty("values").GetProperty("half").GetInt32());
    }

    [Fact]
    public async Task ClassifiesAMissingEntry()
    {
        var exception = await Assert.ThrowsAsync<RuleEngineException>(() =>
            DeriveAsync(Plugin("throw new Error('MISSING_ENTRY: dnd-2024:class:bard');")));

        Assert.Equal(RuleEngineFailure.MissingEntry, exception.Failure);
        Assert.Contains("dnd-2024:class:bard", exception.Reason, StringComparison.Ordinal);
    }

    [Fact]
    public async Task ReadsEntriesFromTheEntrySource()
    {
        var entries = new DictionaryRuleEntrySource(new Dictionary<string, JsonElement>
        {
            ["x:item:rope"] = JsonDocument.Parse("""{"id":"x:item:rope","data":{"weight":5}}""").RootElement,
        });
        var plugin = Plugin(
            "const rope = host.entries.get('x:item:rope'); return { values: { weight: rope.data.weight, missing: host.entries.get('x:item:none') === null ? 1 : 0 } };");

        var result = await _engine.InvokeAsync(plugin, entries, PluginOperation.DeriveStats, Empty, 0, "en", Token);

        Assert.Equal(5, result.GetProperty("values").GetProperty("weight").GetInt32());
        Assert.Equal(1, result.GetProperty("values").GetProperty("missing").GetInt32());
    }

    private static RulePluginScript Plugin(string deriveBody) =>
        new("result", "1.0.0", "1.0", $$"""definePlugin({ deriveStats(character, host) { {{deriveBody}} }, resolveRoll() { return null; } });""");

    private Task<JsonElement> DeriveAsync(RulePluginScript plugin) =>
        _engine.InvokeAsync(plugin, SystemApiFiles.NoEntries, PluginOperation.DeriveStats, Empty, 0, "en", Token);
}
