using System.Text.Json;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.RulePlugins;
using NSubstitute;
using NSubstitute.ExceptionExtensions;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.RulePlugins;

public sealed class GoldenCaseRunnerTests
{
    private static readonly RulePluginScript Plugin = new("dnd-2024", "1.0.0", "1.0", Script);
    private static readonly IRuleEntrySource Entries = new DictionaryRuleEntrySource(new Dictionary<string, JsonElement>());

    private readonly IRuleEngine _engine = Substitute.For<IRuleEngine>();

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task AcceptsTheExpectedResultWhateverTheOrderOfItsProperties()
    {
        Answers("""{"b":2,"a":1}""");

        var report = await Run(Case("""  "expected":{"a":1,"b":2} """));

        Assert.Empty(report.Problems);
        Assert.Equal(1, report.Cases);
    }

    [Fact]
    public async Task ReportsEveryFailedCaseByNameWithShortenedValues()
    {
        Answers($"\"{new string('x', 1000)}\"");

        var report = await Run($"[{CaseObject("first", "\"expected\":1")},{CaseObject("second", "\"error\":\"MISSING_ENTRY\"")}]");

        Assert.Equal(2, report.Problems.Count);
        Assert.StartsWith("golden.json: first: expected 1, got \"xxx", report.Problems[0], StringComparison.Ordinal);
        Assert.StartsWith("golden.json: second: expected the error MISSING_ENTRY, got", report.Problems[1], StringComparison.Ordinal);
        Assert.All(report.Problems, problem => Assert.InRange(problem.Length, 1, 400));
    }

    [Theory]
    [InlineData("\"error\":\"MISSING_ENTRY\"", true)]
    [InlineData("\"error\":\"TIMEOUT\"", false)]
    [InlineData("\"expected\":null", false)]
    public async Task AnExpectedErrorIsTheStartOfTheReason(string expectation, bool passes)
    {
        _engine.InvokeAsync(null!, null!, null!, default, 0, null!, Token).ReturnsForAnyArgs<JsonElement>(
            _ => throw new RuleEngineException(RuleEngineFailure.MissingEntry, "dnd-2024", "deriveStats", "MISSING_ENTRY: gone"));

        var report = await Run(Case(expectation));

        Assert.Equal(passes, report.Problems.Count == 0);
    }

    [Fact]
    public async Task ANullResultCanBeExpected()
    {
        Answers("null");

        Assert.Empty((await Run(Case("\"expected\":null"))).Problems);
    }

    [Fact]
    public async Task PassesASeedAboveTheIntegerRangeAsItsBits()
    {
        Answers("1");

        await Run($"[{CaseObject("big seed", "\"expected\":1", seed: "4294967295")}]");

        await _engine.Received(1).InvokeAsync(
            Plugin, Entries, "deriveStats", Arg.Any<JsonElement>(), -1, "en", Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task LoadsTheScriptAlsoWithoutGoldenCases()
    {
        _engine.WarmUpAsync(null!, Token).ThrowsAsyncForAnyArgs(
            new RuleEngineException(RuleEngineFailure.ScriptError, "dnd-2024", "warmUp", "Unexpected token"));

        var report = await Run(null);

        Assert.Equal((0, "system.js: Unexpected token"), (report.Cases, Assert.Single(report.Problems)));
    }

    [Theory]
    [InlineData("not json", "golden.json: no valid JSON")]
    [InlineData("""[{"name":"a"}]""", "golden.json: /0")]
    public async Task RejectsAnInvalidGoldenFile(string golden, string problem)
    {
        var report = await Run(golden);

        Assert.Contains(report.Problems, candidate => candidate.StartsWith(problem, StringComparison.Ordinal));
        await _engine.DidNotReceiveWithAnyArgs().InvokeAsync(null!, null!, null!, default, 0, null!, Token);
    }

    private void Answers(string result) =>
        _engine.InvokeAsync(null!, null!, null!, default, 0, null!, Token).ReturnsForAnyArgs(ParseJson(result));

    private Task<GoldenCaseReport> Run(string? golden) =>
        new GoldenCaseRunner(_engine).RunAsync(Plugin, Entries, golden, Token);

    private static string Case(string expectation) => $"[{CaseObject("only", expectation)}]";

    private static string CaseObject(string name, string expectation, string seed = "0") =>
        $$"""{"name":"{{name}}","operation":"deriveStats","seed":{{seed}},"input":{},{{expectation}}}""";
}
