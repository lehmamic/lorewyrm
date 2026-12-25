using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Domain.Campaigns;
using DmTool.Domain.RulePlugins;
using Riok.Mapperly.Abstractions;

namespace DmTool.Application.RulePlugins;

[Mapper]
internal static partial class RulePluginMapper
{
    [MapProperty([nameof(RulePlugin.Manifest), nameof(PluginManifest.SystemId)], nameof(RulePluginResponse.SystemId))]
    [MapProperty([nameof(RulePlugin.Manifest), nameof(PluginManifest.Version)], nameof(RulePluginResponse.Version))]
    [MapProperty([nameof(RulePlugin.Manifest), nameof(PluginManifest.Api)], nameof(RulePluginResponse.Api))]
    [MapProperty([nameof(RulePlugin.Manifest), nameof(PluginManifest.Name)], nameof(RulePluginResponse.Name))]
    [MapProperty([nameof(RulePlugin.Manifest), nameof(PluginManifest.Languages)], nameof(RulePluginResponse.Languages))]
    [MapProperty([nameof(RulePlugin.Manifest), nameof(PluginManifest.License)], nameof(RulePluginResponse.License))]
    [MapProperty(nameof(RulePlugin.ManifestJson), nameof(RulePluginResponse.Manifest))]
    [MapPropertyFromSource(nameof(RulePluginResponse.Theme), Use = nameof(ThemeOf))]
    public static partial RulePluginResponse ToResponse(this RulePlugin plugin);

    public static RulePluginScript ToScript(this RulePlugin plugin) =>
        new(plugin.Manifest.SystemId.Value, plugin.Manifest.Version.Value, plugin.Manifest.Api.Value, plugin.Script)
        {
            Name = plugin.Manifest.Name,
        };

    public static CampaignRulePluginResponse ToCampaignRulePlugin(
        this Campaign campaign, ClientRulePlugin current, RulePlugin? pending) =>
        new(
            campaign.Id.Value,
            campaign.RuleSystemMajor,
            current.ForClient?.ToResponse(),
            current.NeedsClientUpdate,
            pending is null
                ? null
                : new RuleSystemUpgradeResponse(
                    current.Latest?.Manifest.Version.Value,
                    pending.Manifest.Version.Value,
                    pending.Manifest.Version.MajorLine));

    private static string? ThemeOf(RulePlugin plugin) => PluginPackEntrySource.Of(plugin).Theme;

    private static string MapId(RulePluginId id) => id.Value;

    private static string MapSystemId(DmTool.Domain.RuleSystems.RuleSystemId id) => id.Value;

    private static string MapVersion(PluginVersion version) => version.Value;

    private static string MapApi(ApiVersion api) => api.Value;
}
