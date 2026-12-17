using System.Text.Json;
using DmTool.Infrastructure.RuleEngine;

namespace DmTool.Infrastructure.Tests.RuleEngine;

public sealed class JintRuleEngineGoldenTests
{
    private readonly JintRuleEngine engine = new(new RuleEngineOptions());

    public static TheoryData<GoldenCase> Cases() =>
        new(JsonSerializer.Deserialize<GoldenCase[]>(
            SystemApiFiles.Read("fixtures/golden.json"), new JsonSerializerOptions(JsonSerializerDefaults.Web))!);

    [Theory]
    [MemberData(nameof(Cases))]
    public async Task ProducesTheGoldenResult(GoldenCase testCase)
    {
        var plugin = SystemApiFiles.ById(testCase.Plugin);
        var ct = TestContext.Current.CancellationToken;

        var result = testCase.Operation switch
        {
            "deriveStats" => await engine.DeriveStatsAsync(plugin, SystemApiFiles.Entries, testCase.Input, ct),
            "resolveRoll" => await engine.ResolveRollAsync(plugin, SystemApiFiles.Entries, testCase.Input, testCase.Seed, ct),
            _ => throw new InvalidOperationException(testCase.Operation),
        };

        Assert.True(
            JsonElement.DeepEquals(testCase.Expected, result),
            $"expected {testCase.Expected.GetRawText()}, got {result.GetRawText()}");
    }
}
