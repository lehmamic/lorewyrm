using System.Diagnostics;
using System.Text.Json;
using DmTool.Infrastructure.RuleEngine;
using Jint;

namespace DmTool.Infrastructure.Tests.RuleEngine;

public sealed class JintRuleEngineBenchmarkTests(ITestOutputHelper output)
{
    private const int Characters = 1_000;

    private static readonly JsonElement Character = JsonDocument.Parse(
        """
        {"classId":"dnd-2024:class:fighter","level":5,"abilities":{"str":16,"dex":12,"con":14,"int":10,"wis":12,"cha":8},
         "armorId":"dnd-2024:armor:chain-mail","shieldId":"dnd-2024:armor:shield"}
        """).RootElement;

    [Fact(Explicit = true)]
    public async Task MeasuresColdStartAndWarmCallsPerCharacter()
    {
        var ct = TestContext.Current.CancellationToken;
        var cold = Stopwatch.StartNew();
        var engine = new JintRuleEngine(new RuleEngineOptions());
        await engine.DeriveStatsAsync(SystemApiFiles.Dnd2024, SystemApiFiles.Entries, Character, ct);
        cold.Stop();

        var samples = new List<double>();
        for (var run = 0; run < 5; run++)
        {
            var warm = Stopwatch.StartNew();
            for (var i = 0; i < Characters; i++)
            {
                await engine.DeriveStatsAsync(SystemApiFiles.Dnd2024, SystemApiFiles.Entries, Character, ct);
            }

            warm.Stop();
            samples.Add(warm.Elapsed.TotalMilliseconds / Characters);
        }

        samples.Sort();
        var reused = MeasureReusedEngine();
        output.WriteLine($"jint cold start (first call incl. parse and JIT): {cold.Elapsed.TotalMilliseconds:F1} ms");
        output.WriteLine($"jint warm per character (fresh engine per call, prepared scripts), median of 5 x {Characters}: {samples[2]:F3} ms");
        output.WriteLine($"jint warm per character (one engine reused, only __dispatch per call): {reused:F3} ms");
        output.WriteLine($"jint warm samples: {string.Join(", ", samples.Select(sample => sample.ToString("F3")))} ms");
    }

    private static double MeasureReusedEngine()
    {
        var engine = new Engine();
        var entries = SystemApiFiles.Entries;
        engine.SetValue("__hostGetEntry", new Func<string, string?>(id => entries.Find(id)?.GetRawText()));
        engine.Execute(SystemApiFiles.ReadHost("primitives.js"));
        engine.Execute(SystemApiFiles.ReadHost("shim-v1.js"));
        engine.Execute(
            $"__register({{\"id\":\"dnd-2024\",\"api\":\"1.0\"}}, function (definePlugin, host, Math, Date) {{\n{SystemApiFiles.Dnd2024.Source}\n}});");
        var input = Character.GetRawText();
        engine.Invoke("__dispatch", "dnd-2024", "deriveStats", input, 0);

        var watch = Stopwatch.StartNew();
        for (var i = 0; i < Characters; i++)
        {
            engine.Invoke("__dispatch", "dnd-2024", "deriveStats", input, 0);
        }

        return watch.Elapsed.TotalMilliseconds / Characters;
    }
}
