using System.Text.Json;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Infrastructure.RuleEngine;

namespace DmTool.Infrastructure.Tests.RuleEngine;

public sealed class JintRuleEngineOptionLimitTests
{
    private readonly JintRuleEngine _engine = new(new RuleEngineOptions());

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Theory]
    [InlineData(1, "en", "At level 1 the number of rare talents you can learn is 1.")]
    [InlineData(1, "de", "Auf Stufe 1 ist die Zahl der seltenen Talente, die du lernen kannst, 1.")]
    [InlineData(2, "en", null)]
    public async Task ReportsMorePicksThanThePluginAllowsAtTheLevel(int level, string locale, string? reason)
    {
        var bundle = SystemApiFiles.Bundle("lantern-guild");
        var request = JsonDocument.Parse($$$"""
            {
              "workflow": "create",
              "step": "lantern",
              "character": {
                "systemId": "lantern-guild",
                "level": {{{level}}},
                "values": {},
                "choices": { "lantern-guild:path:warden#talents": { "options": ["nightwalk", "soot-step"] } },
                "entries": [{ "id": "lantern-guild:path:warden" }]
              }
            }
            """).RootElement;

        var issues = await _engine.InvokeAsync(
            bundle.Script, bundle.Entries, PluginOperation.ValidateStep, request, 0, locale, Token);

        Assert.Equal(
            reason is null ? [] : [("limit-exceeded", "lantern-guild:path:warden#talents", reason)],
            issues.EnumerateArray().Select(issue => (
                issue.GetProperty("code").GetString()!,
                issue.GetProperty("choice").GetString()!,
                issue.GetProperty("message").GetString()!)));
    }
}
