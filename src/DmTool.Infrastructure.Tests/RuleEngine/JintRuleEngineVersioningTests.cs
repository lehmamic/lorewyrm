using System.Text.Json;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Infrastructure.RuleEngine;

namespace DmTool.Infrastructure.Tests.RuleEngine;

public sealed class JintRuleEngineVersioningTests
{
    private static readonly JsonElement Empty = JsonDocument.Parse("{}").RootElement;

    private readonly JintRuleEngine _engine = new(SystemApiFiles.WithTestShims(new RuleEngineOptions()));

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task RunsAV1AndAV2PluginSideBySide()
    {
        var v1 = SystemApiFiles.Dnd2024;
        var v2 = SystemApiFiles.V2Demo;
        var v1Case = v1.Cases.First(testCase => testCase.Operation == PluginOperation.ResolveRoll && testCase.Expected is not null);
        var v2Case = v2.Cases.First(testCase => testCase.Operation == PluginOperation.ResolveRoll);

        var first = await Invoke(v1, v1Case);
        var second = await Invoke(v2, v2Case);
        var again = await Invoke(v1, v1Case);

        Assert.True(JsonElement.DeepEquals(v1Case.Expected!.Value, first));
        Assert.True(JsonElement.DeepEquals(v2Case.Expected!.Value, second));
        Assert.True(JsonElement.DeepEquals(first, again));
    }

    [Fact]
    public async Task ProductionShipsOnlyTheV1Shim()
    {
        var production = new JintRuleEngine(new RuleEngineOptions());

        var exception = await Assert.ThrowsAsync<RuleEngineException>(() =>
            production.InvokeAsync(SystemApiFiles.V2Demo.Script, SystemApiFiles.NoEntries, PluginOperation.DeriveStats, Empty, 0, "en", Token));

        Assert.Equal(RuleEngineFailure.UnsupportedApi, exception.Failure);
    }

    [Theory]
    [InlineData("9.0")]
    [InlineData("beta")]
    [InlineData("1.17")]
    public async Task RefusesAnUnsupportedApi(string api)
    {
        var plugin = SystemApiFiles.Dnd2024.Script with { ApiVersion = api };

        var exception = await Assert.ThrowsAsync<RuleEngineException>(() =>
            _engine.InvokeAsync(plugin, SystemApiFiles.NoEntries, PluginOperation.DeriveStats, Empty, 0, "en", Token));

        Assert.Equal(RuleEngineFailure.UnsupportedApi, exception.Failure);
        Assert.Contains(api, exception.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task RunsAV10PluginOnTheV1Host()
    {
        var plugin = new RulePluginScript("minor", "1.0.0", "1.0", "definePlugin({ deriveStats() { return { values: { a: 1 } }; }, resolveRoll() { return null; } });");

        var result = await _engine.InvokeAsync(plugin, SystemApiFiles.NoEntries, PluginOperation.DeriveStats, Empty, 0, "en", Token);

        Assert.Equal(1, result.GetProperty("values").GetProperty("a").GetInt32());
    }

    [Fact]
    public async Task ReportsAnOperationWithoutResultAsScriptError()
    {
        var silent = new RulePluginScript("silent", "0.0.0", "1.0", "definePlugin({ deriveStats() {}, resolveRoll() {} });");

        var exception = await Assert.ThrowsAsync<RuleEngineException>(() =>
            _engine.InvokeAsync(silent, SystemApiFiles.NoEntries, PluginOperation.DeriveStats, Empty, 0, "en", Token));

        Assert.Equal(RuleEngineFailure.ScriptError, exception.Failure);
        Assert.Contains("INVALID_RESULT", exception.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task ReportsAPluginWithoutRequiredHooksAsScriptError()
    {
        var incomplete = new RulePluginScript("incomplete", "0.0.0", "1.0", "definePlugin({ deriveStats() { return { values: {} }; } });");

        var exception = await Assert.ThrowsAsync<RuleEngineException>(() =>
            _engine.InvokeAsync(incomplete, SystemApiFiles.NoEntries, PluginOperation.DeriveStats, Empty, 0, "en", Token));

        Assert.Equal(RuleEngineFailure.ScriptError, exception.Failure);
        Assert.StartsWith("INVALID_PLUGIN", exception.Reason, StringComparison.Ordinal);
    }

    [Fact]
    public async Task AnswersAMissingOptionalHookWithTheDefault()
    {
        var plugin = new RulePluginScript("minimal", "1.0.0", "1.0", "definePlugin({ deriveStats() { return { values: {} }; }, resolveRoll() { return null; } });");

        var issues = await _engine.InvokeAsync(plugin, SystemApiFiles.NoEntries, PluginOperation.ValidateChoices, Empty, 0, "en", Token);

        Assert.Equal(JsonValueKind.Array, issues.ValueKind);
        Assert.Equal(0, issues.GetArrayLength());
    }

    [Fact]
    public async Task RefusesAnOperationOutsideTheContract() =>
        await Assert.ThrowsAsync<ArgumentOutOfRangeException>(() =>
            _engine.InvokeAsync(SystemApiFiles.Dnd2024.Script, SystemApiFiles.NoEntries, "eval", Empty, 0, "en", Token));

    [Fact]
    public async Task PassesTheLocaleToTheHost()
    {
        var plugin = new RulePluginScript(
            "locale", "1.0.0", "1.0",
            "definePlugin({ deriveStats(c, h) { return { values: {}, tags: [h.locale, h.localize({ en: 'one', de: 'eins' })] }; }, resolveRoll() { return null; } });");

        var result = await _engine.InvokeAsync(plugin, SystemApiFiles.NoEntries, PluginOperation.DeriveStats, Empty, 0, "de", Token);

        Assert.Equal(["de", "eins"], result.GetProperty("tags").EnumerateArray().Select(tag => tag.GetString()));
    }

    [Fact]
    public async Task RunsTheNewSourceWhenAPluginChangesWithoutANewVersion()
    {
        var first = new RulePluginScript("edited", "1.0.0", "1.0", "definePlugin({ deriveStats() { return { values: { edit: 1 } }; }, resolveRoll() { return null; } });");
        var second = first with { Source = first.Source.Replace("edit: 1", "edit: 2", StringComparison.Ordinal) };

        var before = await _engine.InvokeAsync(first, SystemApiFiles.NoEntries, PluginOperation.DeriveStats, Empty, 0, "en", Token);
        var after = await _engine.InvokeAsync(second, SystemApiFiles.NoEntries, PluginOperation.DeriveStats, Empty, 0, "en", Token);

        Assert.Equal(1, before.GetProperty("values").GetProperty("edit").GetInt32());
        Assert.Equal(2, after.GetProperty("values").GetProperty("edit").GetInt32());
    }

    private Task<JsonElement> Invoke(PluginBundle bundle, GoldenCase testCase) =>
        _engine.InvokeAsync(bundle.Script, bundle.Entries, testCase.Operation, testCase.Input, testCase.Seed, testCase.Locale ?? "en", Token);
}
