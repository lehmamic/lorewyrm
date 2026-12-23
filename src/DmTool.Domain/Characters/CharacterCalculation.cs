using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;
using NodaTime;

namespace DmTool.Domain.Characters;

public sealed record CharacterCalculation(
    string PluginVersion,
    Instant CalculatedAt,
    string Stats,
    IReadOnlyDictionary<string, string> Rolls,
    IReadOnlyDictionary<ContentPackId, string>? ContentPacks = null)
{
    public const string MissingPackVersion = "";

    public bool IsOutdated(PluginVersion plugin, IReadOnlyDictionary<ContentPackId, string> installedPacks) =>
        PluginVersion != plugin.Value
        || ContentPacks is null
        || ContentPacks.Any(pack => installedPacks.GetValueOrDefault(pack.Key, MissingPackVersion) != pack.Value);
}
