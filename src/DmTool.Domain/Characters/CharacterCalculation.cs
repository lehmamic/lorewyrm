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

    public bool IsOutdated(RulePlugin plugin, IReadOnlyCollection<ContentPack> installedPacks) =>
        PluginVersion != plugin.Manifest.Version.Value
        || (plugin.Manifest.Version.IsDevelopment && CalculatedAt < plugin.InstalledAt)
        || ContentPacks is null
        || ContentPacks.Any(used => IsOutdated(used.Value, installedPacks.FirstOrDefault(pack => pack.Id == used.Key)))
        || installedPacks.Any(pack => pack.SystemId == plugin.Manifest.SystemId && pack.Retirement?.ChangedAt > CalculatedAt);

    private bool IsOutdated(string usedVersion, ContentPack? installed) =>
        usedVersion != (installed?.Version ?? MissingPackVersion)
        || (installed is { IsDevelopment: true } && CalculatedAt < installed.ImportedAt);
}
