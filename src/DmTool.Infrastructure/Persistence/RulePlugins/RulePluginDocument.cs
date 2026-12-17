using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.RulePlugins;

internal sealed record RulePluginDocument(
    string Id,
    string SystemId,
    string Version,
    string Api,
    IReadOnlyDictionary<string, string> Name,
    IReadOnlyList<string> Languages,
    string License,
    string Manifest,
    string Script,
    string Pack,
    string ContentHash,
    Instant InstalledAt)
{
    public const string CollectionName = "rulePlugins";

    public static RulePluginDocument From(RulePlugin plugin) =>
        new(
            plugin.Id.Value,
            plugin.Manifest.SystemId.Value,
            plugin.Manifest.Version.Value,
            plugin.Manifest.Api.Value,
            new Dictionary<string, string>(plugin.Manifest.Name, StringComparer.Ordinal),
            [.. plugin.Manifest.Languages],
            plugin.Manifest.License,
            plugin.ManifestJson,
            plugin.Script,
            plugin.Pack,
            plugin.ContentHash,
            plugin.InstalledAt);

    public RulePlugin ToRulePlugin() =>
        new(
            RulePluginId.From(Id),
            new PluginManifest(
                RuleSystemId.From(SystemId),
                PluginVersion.From(Version),
                ApiVersion.From(Api),
                Name,
                Languages,
                License),
            Manifest,
            Script,
            Pack,
            ContentHash,
            InstalledAt);
}
