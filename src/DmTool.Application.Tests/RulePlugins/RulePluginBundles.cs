using System.Text.Json;
using DmTool.Application.RulePlugins.Commands.InstallRulePlugin;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using DmTool.Testing;

namespace DmTool.Application.Tests.RulePlugins;

internal static class RulePluginBundles
{
    public const string Script = "definePlugin({ deriveStats() { return { values: {} }; }, resolveRoll() { return null; } });";

    public const string Pack =
        """{"entries":[{"id":"dnd-2024:class:fighter","type":"class","name":{"en":"Fighter","de":"Kämpfer"}}]}""";

    private const string EmptyPack = """{"entries":[]}""";

    public static string Manifest(
        string version = "1.0.0", string api = "1.0", string id = "dnd-2024", string languages = """["en","de"]""") =>
        $$"""
        {"id":"{{id}}","version":"{{version}}","api":"{{api}}","name":{"en":"D&D","de":"D&D"},"languages":{{languages}},"license":"proprietary"}
        """;

    public static InstallRulePluginCommand Install(
        string version = "1.0.0", string script = Script, string pack = Pack, string api = "1.0") =>
        new(Manifest(version, api), script, pack);

    public static RulePlugin Plugin(
        string version, string script = Script, string pack = Pack, string api = "1.0") =>
        RulePlugin.Install(
            PluginManifest.Create(
                RuleSystemCatalog.DnD2024,
                PluginVersion.From(version),
                ApiVersion.From(api),
                new Dictionary<string, string> { ["en"] = "D&D", ["de"] = "D&D" },
                ["en", "de"],
                "proprietary"),
            Manifest(version, api),
            script,
            pack,
            WorldFactory.CreatedAt);

    public static RulePlugin PluginOf(
        string system,
        string version = "1.0.0",
        string name = "Chess",
        string germanName = "Schach",
        string pack = EmptyPack) =>
        RulePlugin.Install(
            PluginManifest.Create(
                RuleSystemId.From(system),
                PluginVersion.From(version),
                ApiVersion.From("1.0"),
                new Dictionary<string, string> { ["en"] = name, ["de"] = germanName },
                ["en", "de"],
                "proprietary"),
            Manifest(version, id: system),
            Script,
            pack,
            WorldFactory.CreatedAt);

    public static string FacetPack(params string[] facets) => $$"""{"entries":[],"facets":[{{string.Join(',', facets)}}]}""";

    public static string Facet(string type, string key, string label, string values = "{}") =>
        $$$"""{"type":"{{{type}}}","key":"{{{key}}}","label":{"en":"{{{label}}}"},"values":{{{values}}}}""";

    public static JsonElement ParseJson(string text) => JsonDocument.Parse(text).RootElement.Clone();
}
