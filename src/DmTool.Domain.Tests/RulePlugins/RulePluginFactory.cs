using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using NodaTime;

namespace DmTool.Domain.Tests.RulePlugins;

internal static class RulePluginFactory
{
    public static RulePlugin Plugin(string version, string api = "1.0", string script = "definePlugin({});") =>
        RulePlugin.Install(
            PluginManifest.Create(
                RuleSystemCatalog.DnD2024,
                PluginVersion.From(version),
                ApiVersion.From(api),
                new Dictionary<string, string> { ["en"] = "Test" },
                ["en", "de"],
                "MIT"),
            "{}",
            script,
            """{"entries":[]}""",
            Instant.FromUtc(2026, 12, 17, 12, 0));
}
