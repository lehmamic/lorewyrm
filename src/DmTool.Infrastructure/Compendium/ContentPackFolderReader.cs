using DmTool.Application.Abstractions.Compendium;
using Microsoft.Extensions.Logging;

namespace DmTool.Infrastructure.Compendium;

internal sealed partial class ContentPackFolderReader(CompendiumOptions options, ILogger<ContentPackFolderReader> logger)
    : IContentPackSource
{
    private const string PackFile = "pack.json";
    private const string ImagesFolder = "images";

    public async Task<IReadOnlyList<ContentPackBundle>> ListAsync(CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(options.PackPath))
        {
            return [];
        }

        if (!Directory.Exists(options.PackPath))
        {
            LogMissingFolder(options.PackPath);
            return [];
        }

        var bundles = new List<ContentPackBundle>();
        foreach (var directory in Directory.EnumerateDirectories(options.PackPath).Order(StringComparer.Ordinal))
        {
            var pack = Path.Combine(directory, PackFile);
            if (!File.Exists(pack))
            {
                continue;
            }

            var images = new Dictionary<string, byte[]>(StringComparer.Ordinal);
            var imageFolder = Path.Combine(directory, ImagesFolder);
            if (Directory.Exists(imageFolder))
            {
                foreach (var file in Directory.EnumerateFiles(imageFolder))
                {
                    images[Path.GetFileName(file)] = await File.ReadAllBytesAsync(file, cancellationToken);
                }
            }

            bundles.Add(new ContentPackBundle(
                Path.GetFileName(directory), await File.ReadAllTextAsync(pack, cancellationToken), images));
        }

        return bundles;
    }

    [LoggerMessage(Level = LogLevel.Warning, Message = "The content pack folder {Path} does not exist; no compendium is imported.")]
    private partial void LogMissingFolder(string path);
}
