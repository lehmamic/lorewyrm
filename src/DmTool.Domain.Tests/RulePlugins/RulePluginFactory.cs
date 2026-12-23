using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using NodaTime;

namespace DmTool.Domain.Tests.RulePlugins;

internal static class RulePluginFactory
{
    public static RulePlugin Plugin(
        string version,
        string api = "1.0",
        string script = "definePlugin({});",
        string? system = null,
        string name = "Test",
        string? germanName = null,
        Instant? installedAt = null) =>
        RulePlugin.Install(
            PluginManifest.Create(
                system is null ? RuleSystemCatalog.DnD2024 : RuleSystemId.From(system),
                PluginVersion.From(version),
                ApiVersion.From(api),
                germanName is null
                    ? new Dictionary<string, string> { ["en"] = name }
                    : new Dictionary<string, string> { ["en"] = name, ["de"] = germanName },
                ["en", "de"],
                "MIT"),
            "{}",
            script,
            """{"entries":[]}""",
            installedAt ?? Instant.FromUtc(2026, 12, 17, 12, 0));
}
