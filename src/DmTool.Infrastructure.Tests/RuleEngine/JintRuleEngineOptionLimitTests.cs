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

    [Theory]
    [InlineData(false, """["heron-call"]""", null, true)]
    [InlineData(true, """["heron-call"]""", null, false)]
    [InlineData(false, """["heron-call"]""", """["heron-call"]""", false)]
    [InlineData(false, """["eel-murmur"]""", """["heron-call"]""", true)]
    [InlineData(false, """["heron-call","eel-murmur"]""", """["heron-call"]""", true)]
    [InlineData(false, """["heron-call","heron-call"]""", """["heron-call"]""", true)]
    public async Task SparesWhatAFinishedCharacterKeptAsTheScriptHostDoes(bool allowsRare, string picked, string? kept, bool isRefused)
    {
        const string key = "reed-ferry:crew:pole#tongues";
        var bundle = SystemApiFiles.Bundle("reed-ferry");
        var request = JsonSerializer.SerializeToElement(new
        {
            workflow = "change",
            step = "tongues",
            character = new
            {
                systemId = "reed-ferry",
                values = new { },
                choices = new Dictionary<string, object> { [key] = new { entries = Tongues(picked) } },
                entries = new[] { new { id = "reed-ferry:crew:pole" } },
            },
            ruleOptions = new Dictionary<string, bool> { ["rare-tongues"] = allowsRare, ["river-lore"] = true },
            kept = new
            {
                choices = kept is null
                    ? new Dictionary<string, object>()
                    : new Dictionary<string, object> { [key] = new { entries = Tongues(kept) } },
                entries = Array.Empty<string>(),
            },
        });

        var issues = await _engine.InvokeAsync(
            bundle.Script, bundle.Entries, PluginOperation.ValidateStep, request, 0, "en", Token);

        string[] rare = isRefused ? ["Rare tongues need the permission of the game master."] : [];
        string[] repeated = Tongues(picked).Distinct().Count() < Tongues(picked).Count()
            ? ["An option is chosen more often than allowed."]
            : [];
        Assert.Equal(
            [.. rare, .. repeated],
            issues.EnumerateArray().Select(issue => issue.GetProperty("message").GetString()!));
    }

    private static IEnumerable<string> Tongues(string slugs) =>
        JsonSerializer.Deserialize<string[]>(slugs)!.Select(slug => $"reed-ferry:tongue:{slug}");
}
