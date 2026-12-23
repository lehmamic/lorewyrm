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

    public async Task<IReadOnlyList<RulePluginBundle>> ListAsync(CancellationToken cancellationToken)
    {
        var root = options.ResolvedBundlePath;
        if (!Directory.Exists(root))
        {
            LogMissingFolder(root);
            return [];
        }

        var bundles = new List<RulePluginBundle>();
        foreach (var directory in Directory.EnumerateDirectories(root).Order(StringComparer.Ordinal))
        {
            var manifest = Path.Combine(directory, ManifestFile);
            var script = Path.Combine(directory, ScriptFile);
            if (!File.Exists(manifest) || !File.Exists(script))
            {
                LogIncompleteBundle(directory);
                continue;
            }

            var pack = Path.Combine(directory, PackFile);
            bundles.Add(new RulePluginBundle(
                Path.GetFileName(directory),
                await File.ReadAllTextAsync(manifest, cancellationToken),
                await File.ReadAllTextAsync(script, cancellationToken),
                File.Exists(pack) ? await File.ReadAllTextAsync(pack, cancellationToken) : RulePluginBundle.EmptyPack)
            {
                Compendium = await ContentPackFolders.ReadAsync(Path.Combine(directory, CompendiumFolder), cancellationToken),
            });
        }

        return bundles;
    }

    [LoggerMessage(Level = LogLevel.Warning, Message = "No rule plugin bundles at {Path}; run npm run build:systems before building the server.")]
    private partial void LogMissingFolder(string path);

    [LoggerMessage(Level = LogLevel.Warning, Message = "Skipping the rule plugin bundle {Path}: it needs manifest.json and system.js.")]
    private partial void LogIncompleteBundle(string path);
}
