using System.Text.Json;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Infrastructure.RuleEngine;

namespace DmTool.Infrastructure.Tests.RuleEngine;

public sealed class RulePluginContractTests
{
    private readonly JintRuleEngine _engine = new(SystemApiFiles.WithTestShims(new RuleEngineOptions()));

    public static TheoryData<string, string> Cases()
    {
        var data = new TheoryData<string, string>();
        foreach (var bundle in SystemApiFiles.Bundles.Values.OrderBy(bundle => bundle.Id, StringComparer.Ordinal))
        {
            foreach (var testCase in bundle.Cases)
            {
                data.Add(bundle.Id, testCase.Name);
            }
        }

        return data;
    }

    [Fact]
    public void FindsTheBuiltPluginBundles()
    {
        Assert.True(SystemApiFiles.Bundles.Count > 0, SystemApiFiles.MissingBundles);
        Assert.Contains("dnd-2024", SystemApiFiles.Bundles.Keys);
        Assert.All(SystemApiFiles.Bundles.Values, bundle => Assert.NotEmpty(bundle.Cases));
    }

    [Theory]
    [MemberData(nameof(Cases))]
    public async Task ProducesTheGoldenResult(string plugin, string name)
    {
        var bundle = SystemApiFiles.Bundle(plugin);
        var testCase = bundle.Cases.Single(candidate => candidate.Name == name);

        var invocation = () => _engine.InvokeAsync(
            bundle.Script,
            bundle.Entries,
            testCase.Operation,
            testCase.Input,
            testCase.Seed,
            testCase.Locale ?? "en",
            TestContext.Current.CancellationToken);

        if (testCase.Error is { } error)
        {
            var exception = await Assert.ThrowsAsync<RuleEngineException>(invocation);
            Assert.StartsWith(error, exception.Reason, StringComparison.Ordinal);
            return;
        }

        var result = await invocation();
        Assert.True(
            JsonElement.DeepEquals(testCase.Expected!.Value, result),
            $"expected {testCase.Expected.Value.GetRawText()}, got {result.GetRawText()}");
    }
}
