using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Cleanup;

internal sealed class UsedRulePlugins(
    IReadOnlyDictionary<(RuleSystemId SystemId, int Major), int> campaigns,
    IReadOnlyCollection<CharacterRuleSystem> charactersWithoutCampaign,
    IReadOnlySet<RuleSystemId> systemsWithContent,
    PluginUpdatePolicy updates)
{
    public int CampaignsOn(RulePlugin plugin, IReadOnlyCollection<RulePlugin> installed) =>
        IsReplaced(plugin, installed)
            ? 0
            : campaigns.GetValueOrDefault((plugin.Manifest.SystemId, plugin.Manifest.Version.MajorLine));

    public PluginVersionUse UseOf(RulePlugin plugin, IReadOnlyCollection<RulePlugin> installed)
    {
        if (IsReplaced(plugin, installed))
        {
            return PluginVersionUse.None;
        }

        if (CampaignsOn(plugin, installed) > 0)
        {
            return PluginVersionUse.Campaigns;
        }

        var (systemId, version) = (plugin.Manifest.SystemId, plugin.Manifest.Version);
        RulePlugin[] others = [.. installed.Where(other => other.Id != plugin.Id && other.Manifest.SystemId == systemId)];
        if (!updates.Accepts(version) || updates.Resolve(others, version.MajorLine) is not null)
        {
            return PluginVersionUse.None;
        }

        var players = charactersWithoutCampaign.Where(character =>
            character.SystemId == systemId
            && updates.PlayableMajor([plugin, .. others], character.Major) == version.MajorLine);
        if (updates.PendingUpgrade(others, version.MajorLine) is { } upgrade)
        {
            // Who refused the upgrade is not converted to it, so nothing could take over.
            return players.Any(character => character.Refused.Refuses(upgrade.Manifest.Version))
                ? PluginVersionUse.Characters
                : PluginVersionUse.None;
        }

        if (players.Any())
        {
            return PluginVersionUse.Characters;
        }

        return systemsWithContent.Contains(systemId) && updates.Latest(others) is null
            ? PluginVersionUse.Compendium
            : PluginVersionUse.None;
    }

    private bool IsReplaced(RulePlugin plugin, IEnumerable<RulePlugin> installed) =>
        updates.Resolve(
            installed.Where(other => other.Manifest.SystemId == plugin.Manifest.SystemId),
            plugin.Manifest.Version.MajorLine)?.Manifest.Version > plugin.Manifest.Version;
}
