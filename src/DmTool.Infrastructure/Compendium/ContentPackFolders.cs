using DmTool.Application.Abstractions.Compendium;

namespace DmTool.Infrastructure.Compendium;

internal static class ContentPackFolders
{
    private const string PackFile = "pack.json";
    private const string ImagesFolder = "images";

    public static async Task<IReadOnlyList<ContentPackBundle>> ReadAsync(string root, CancellationToken cancellationToken)
    {
        if (!Directory.Exists(root))
        {
            return [];
        }

        var bundles = new List<ContentPackBundle>();
        foreach (var directory in Directory.EnumerateDirectories(root).Order(StringComparer.Ordinal))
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
}
