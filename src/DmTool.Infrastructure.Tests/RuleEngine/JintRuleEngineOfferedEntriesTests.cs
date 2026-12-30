using System.Diagnostics;
using System.Text.Json;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Infrastructure.RuleEngine;

namespace DmTool.Infrastructure.Tests.RuleEngine;

public sealed class JintRuleEngineOfferedEntriesTests(ITestOutputHelper output)
{
    private const string Locks =
        """
        definePlugin({
          deriveStats: function () { return { values: {} }; },
          resolveRoll: function () { return { dice: [] }; },
          options: function (request, host) {
            var states = {};
            var isLocked = {};
            Object.keys(request.offered).forEach(function (key) {
              var locked = request.offered[key].filter(function (id) {
                if (isLocked[id] === undefined) { isLocked[id] = host.entries.get(id).data.level > 1; }
                return isLocked[id];
              });
              states[key] = { limits: [{ options: locked, max: 0 }] };
            });
            return { states: states };
          },
        });
        """;

    private static readonly RulePluginScript Plugin = new("offers", "1.0.0", "1.53", Locks);

    [Theory]
    [InlineData(20, 500)]
    [InlineData(40, 1_000)]
    public async Task StaysWithinTheStatementsAndMemoryWhenAPluginLoadsEveryOfferedEntryOnce(int choices, int ids)
    {
        var (request, entries) = Request(choices, ids);

        // A busy machine must not fail it, the benchmark below measures the time
        var engine = new JintRuleEngine(new RuleEngineOptions { Timeout = TimeSpan.FromMinutes(1) });
        var options = await AskAsync(engine, request, entries);
        var issues = await AskAsync(engine, request, entries, PluginOperation.ValidateStep);

        var states = options.GetProperty("states").EnumerateObject().ToList();
        Assert.Equal(choices, states.Count);
        Assert.All(
            states,
            state => Assert.Equal(ids / 2, state.Value.GetProperty("limits")[0].GetProperty("options").GetArrayLength()));
        Assert.Equal(0, issues.GetArrayLength());
    }

    [Theory(Explicit = true)]
    [InlineData(1, 1)]
    [InlineData(20, 500)]
    [InlineData(40, 1_000)]
    public async Task MeasuresTheOfferedEntries(int choices, int ids)
    {
        var (request, entries) = Request(choices, ids);
        var engine = new JintRuleEngine(new RuleEngineOptions());
        await AskAsync(engine, request, entries);

        var call = new List<double>();
        for (var run = 0; run < 15; run++)
        {
            var start = Stopwatch.GetTimestamp();
            await AskAsync(engine, request, entries);
            call.Add(Stopwatch.GetElapsedTime(start).TotalMilliseconds);
        }

        output.WriteLine(
            $"{choices} choices x {ids} ids, {request.GetRawText().Length / 1024.0:F1} KB: "
            + $"options {call.Order().ElementAt(7):F1} ms (median of 15)");
    }

    private static Task<JsonElement> AskAsync(
        JintRuleEngine engine, JsonElement request, IRuleEntrySource entries, string operation = PluginOperation.Options) =>
        engine.InvokeAsync(
            Plugin, entries, operation, request, 0, "en", TestContext.Current.CancellationToken);

    private static (JsonElement Request, IRuleEntrySource Entries) Request(int choices, int ids)
    {
        string[] offered = [.. Enumerable.Range(0, ids).Select(id => $"offers:trinket:invented-trinket-{id:D5}")];
        var text = new string('x', 1_000);
        var entries = offered.Select((id, index) => (id, Entry: JsonSerializer.SerializeToElement(
            new
            {
                id,
                type = "trinket",
                name = new { en = $"Trinket {index}" },
                description = new { en = text },
                data = new { level = 1 + index % 2 },
            })));
        var request = JsonSerializer.SerializeToElement(new
        {
            workflow = "create",
            step = "trinkets",
            character = new { systemId = "offers", values = new { }, choices = new { }, entries = Array.Empty<object>() },
            offered = Enumerable.Range(0, choices).ToDictionary(choice => $"create#pick-{choice}", _ => offered),
        });

        return (request, new DictionaryRuleEntrySource(entries.ToDictionary(entry => entry.id, entry => entry.Entry)));
    }
}
