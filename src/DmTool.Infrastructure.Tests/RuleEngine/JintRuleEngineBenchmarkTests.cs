using System.Diagnostics;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Infrastructure.RuleEngine;

namespace DmTool.Infrastructure.Tests.RuleEngine;

public sealed class JintRuleEngineBenchmarkTests(ITestOutputHelper output)
{
    private const int Characters = 1_000;

    [Fact(Explicit = true)]
    public async Task MeasuresColdStartWarmUpAndWarmCallsPerCharacter()
    {
        var ct = TestContext.Current.CancellationToken;
        var bundle = SystemApiFiles.Dnd2024;
        var character = bundle.Cases.First(testCase => testCase.Operation == PluginOperation.DeriveStats && testCase.Expected is not null).Input;

        var cold = Stopwatch.StartNew();
        var engine = new JintRuleEngine(new RuleEngineOptions());
        await engine.InvokeAsync(bundle.Script, bundle.Entries, PluginOperation.DeriveStats, character, 0, "en", ct);
        cold.Stop();

        var warmUp = Stopwatch.StartNew();
        var warmed = new JintRuleEngine(new RuleEngineOptions());
        await warmed.WarmUpAsync([bundle.Script], ct);
        warmUp.Stop();

        var samples = new List<double>();
        for (var run = 0; run < 5; run++)
        {
            var warm = Stopwatch.StartNew();
            for (var i = 0; i < Characters; i++)
            {
                await engine.InvokeAsync(bundle.Script, bundle.Entries, PluginOperation.DeriveStats, character, 0, "en", ct);
            }

            warm.Stop();
            samples.Add(warm.Elapsed.TotalMilliseconds / Characters);
        }

        samples.Sort();
        output.WriteLine($"jint cold start (first call incl. parse and JIT): {cold.Elapsed.TotalMilliseconds:F1} ms");
        output.WriteLine($"jint warm-up of one plugin: {warmUp.Elapsed.TotalMilliseconds:F1} ms");
        output.WriteLine($"jint warm per character (fresh engine per call, prepared scripts), median of 5 x {Characters}: {samples[2]:F3} ms");
    }
}
