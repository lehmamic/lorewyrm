using DmTool.Application.RulePlugins;
using DmTool.Infrastructure.RuleEngine;

namespace DmTool.Infrastructure.Tests.RuleEngine;

public sealed class GoldenCaseRunnerTests
{
    private readonly GoldenCaseRunner _runner = new(new JintRuleEngine(SystemApiFiles.WithTestShims(new RuleEngineOptions())));

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    public static TheoryData<string> Plugins() => [.. SystemApiFiles.Bundles.Keys.Order(StringComparer.Ordinal)];

    [Theory]
    [MemberData(nameof(Plugins))]
    public async Task EveryBuiltPluginPassesItsGoldenCases(string id)
    {
        var bundle = SystemApiFiles.Bundle(id);

        var report = await _runner.RunAsync(bundle.Script, bundle.Entries, Golden(id), Token);

        Assert.Empty(report.Problems);
        Assert.Equal(bundle.Cases.Count, report.Cases);
    }

    [Fact]
    public async Task AChangedExpectationIsReportedWithTheNameOfTheCase()
    {
        const string golden =
            """[{"name":"wrong","operation":"deriveStats","seed":0,"input":{"systemId":"dnd-2024","level":1,"values":{},"choices":{},"entries":[]},"expected":{"values":{}}}]""";
        var bundle = SystemApiFiles.Dnd2024;

        var report = await _runner.RunAsync(bundle.Script, bundle.Entries, golden, Token);

        Assert.StartsWith("golden.json: wrong: expected", Assert.Single(report.Problems), StringComparison.Ordinal);
    }

    [Fact]
    public async Task ASyntaxErrorIsAProblemOfTheScript()
    {
        var script = SystemApiFiles.Dnd2024.Script with { Source = "definePlugin({" };

        var report = await _runner.RunAsync(script, SystemApiFiles.NoEntries, null, Token);

        Assert.StartsWith("system.js: ", Assert.Single(report.Problems), StringComparison.Ordinal);
    }

    private static string Golden(string id) =>
        new[] { "src/systems", "src/packages/plugin-api/fixtures/plugins" }
            .Select(root => Path.Combine(SystemApiFiles.RepositoryRoot, root, id, "golden.json"))
            .Where(File.Exists)
            .Select(File.ReadAllText)
            .First();
}
