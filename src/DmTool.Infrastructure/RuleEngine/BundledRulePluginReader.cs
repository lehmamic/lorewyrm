using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Infrastructure.Compendium;
using Microsoft.Extensions.Logging;

namespace DmTool.Infrastructure.RuleEngine;

internal sealed partial class BundledRulePluginReader(RulePluginOptions options, ILogger<BundledRulePluginReader> logger)
    : IRulePluginBundleSource
{
    private const string ManifestFile = "manifest.json";
    private const string ScriptFile = "system.js";
    private const string PackFile = "pack.json";
    private const string CompendiumFolder = "compendium";
    private const string BuildFolder = "dist";

    public async Task<IReadOnlyList<RulePluginBundle>> ListAsync(CancellationToken cancellationToken)
    {
        var root = options.ResolvedBundlePath;
        if (!Directory.Exists(root))
        {
            return [];
        }

        var bundles = new List<RulePluginBundle>();
        foreach (var plugin in Directory.EnumerateDirectories(root).Order(StringComparer.Ordinal))
        {
            var directory = IsBundle(plugin) ? plugin : Path.Combine(plugin, BuildFolder);
            if (!IsBundle(directory))
            {
                LogIncompleteBundle(plugin);
                continue;
            }

            var manifest = Path.Combine(directory, ManifestFile);
            var script = Path.Combine(directory, ScriptFile);
            var pack = Path.Combine(directory, PackFile);
            bundles.Add(new RulePluginBundle(
                Path.GetFileName(plugin),
                await File.ReadAllTextAsync(manifest, cancellationToken),
                await File.ReadAllTextAsync(script, cancellationToken),
                File.Exists(pack) ? await File.ReadAllTextAsync(pack, cancellationToken) : RulePluginBundle.EmptyPack)
            {
                Compendium = await ContentPackFolders.ReadAsync(Path.Combine(directory, CompendiumFolder), cancellationToken),
            });
        }

        return bundles;
    }

    private static bool IsBundle(string directory) =>
        File.Exists(Path.Combine(directory, ManifestFile)) && File.Exists(Path.Combine(directory, ScriptFile));

    [LoggerMessage(Level = LogLevel.Warning, Message = "Skipping the rule plugin bundle {Path}: it needs manifest.json and system.js.")]
    private partial void LogIncompleteBundle(string path);
}
