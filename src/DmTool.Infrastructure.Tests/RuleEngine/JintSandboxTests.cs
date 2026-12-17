using System.Text.Json;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Infrastructure.RuleEngine;

namespace DmTool.Infrastructure.Tests.RuleEngine;

public sealed class JintSandboxTests
{
    private const string Probe =
        """
        definePlugin({
          deriveStats() {
            const probe = (read) => { try { return String(read()); } catch (error) { return 'blocked'; } };
            return {
              values: {},
              probe: {
                system: typeof System,
                importNamespace: typeof importNamespace,
                clrHelper: typeof clrHelper,
                date: typeof Date,
                random: probe(() => Math.random()),
                globalRandom: probe(() => globalThis.Math.random()),
                globalDate: typeof globalThis.Date,
                functionDate: probe(() => typeof new Function('return Date')()),
                hostGetEntry: typeof host.entries.get,
              },
            };
          },
          resolveRoll() { return null; },
        });
        """;

    [Fact]
    public async Task GivesThePluginNoClrAccessAndNoNondeterminism()
    {
        var engine = new JintRuleEngine(new RuleEngineOptions());
        var plugin = new RulePluginScript("probe", "0.0.0", "1.0", Probe);

        var result = await engine.InvokeAsync(
            plugin, SystemApiFiles.NoEntries, PluginOperation.DeriveStats, JsonDocument.Parse("{}").RootElement, 0, "en",
            TestContext.Current.CancellationToken);

        var expected = JsonDocument.Parse(
            """
            {"system":"undefined","importNamespace":"undefined","clrHelper":"undefined","date":"undefined",
             "random":"blocked","globalRandom":"blocked","globalDate":"undefined","functionDate":"undefined",
             "hostGetEntry":"function"}
            """).RootElement;
        Assert.True(JsonElement.DeepEquals(expected, result.GetProperty("probe")), result.GetRawText());
    }
}
