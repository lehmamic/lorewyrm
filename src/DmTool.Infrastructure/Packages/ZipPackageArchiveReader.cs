using System.IO.Compression;
using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Packages;
using DmTool.Application.Packages;

namespace DmTool.Infrastructure.Packages;

internal sealed class ZipPackageArchiveReader(PackageArchiveLimits limits) : IPackageArchiveReader
{
    private const string ManifestFile = "manifest.json";
    private const string ScriptFile = "system.js";
    private const string PackFile = "pack.json";
    private const string GoldenFile = "golden.json";
    private const string ImagesFolder = "images";
    private const string CompendiumFolder = "compendium";
    private const int BufferSize = 81_920;

    public async Task<PackageContent> ReadAsync(Stream archive, CancellationToken cancellationToken)
    {
        using var buffered = new MemoryStream();
        await archive.CopyToAsync(buffered, cancellationToken);
        buffered.Position = 0;

        try
        {
            using var zip = new ZipArchive(buffered, ZipArchiveMode.Read);
            return await ReadAsync(zip, cancellationToken);
        }
        catch (InvalidDataException exception)
        {
            throw Rejected($"the upload is no valid zip archive ({exception.Message})");
        }
    }

    private async Task<PackageContent> ReadAsync(ZipArchive zip, CancellationToken cancellationToken)
    {
        if (zip.Entries.Count > limits.MaxEntries)
        {
            throw Rejected($"the archive has more than {limits.MaxEntries} entries");
        }

        var remaining = limits.MaxUnpackedBytes;
        var files = new Dictionary<string, byte[]>(StringComparer.Ordinal);
        var compendiumFolders = new SortedSet<string>(StringComparer.Ordinal);

        foreach (var entry in zip.Entries)
        {
            var path = entry.FullName.Split('/');
            if (path is [CompendiumFolder, { Length: > 0 } folder, _, ..])
            {
                compendiumFolders.Add(folder);
            }

            if (!IsPartOfAPackage(path))
            {
                continue;
            }

            if (files.ContainsKey(entry.FullName))
            {
                throw Rejected($"the archive contains {entry.FullName} twice");
            }

            var data = await UnpackAsync(entry, remaining, cancellationToken);
            remaining -= data.Length;
            files[entry.FullName] = data;
        }

        return new PackageContent(
            TextOf(files, ManifestFile),
            TextOf(files, ScriptFile),
            TextOf(files, PackFile),
            TextOf(files, GoldenFile),
            ImagesOf(files, string.Empty),
            ReadCompendium(files, compendiumFolders));
    }

    private static bool IsPartOfAPackage(string[] path) => path is
        [ManifestFile or ScriptFile or PackFile or GoldenFile]
        or [ImagesFolder, { Length: > 0 }]
        or [CompendiumFolder, { Length: > 0 }, PackFile]
        or [CompendiumFolder, { Length: > 0 }, ImagesFolder, { Length: > 0 }];

    private static List<ContentPackBundle> ReadCompendium(Dictionary<string, byte[]> files, IEnumerable<string> folders)
    {
        var bundles = new List<ContentPackBundle>();
        var problems = new List<string>();

        foreach (var folder in folders)
        {
            var root = $"{CompendiumFolder}/{folder}/";
            if (TextOf(files, root + PackFile) is { } pack)
            {
                bundles.Add(new ContentPackBundle(folder, pack, ImagesOf(files, root)));
            }
            else
            {
                problems.Add($"{CompendiumFolder}/{folder}: the folder has no {PackFile}");
            }
        }

        return problems.Count == 0 ? bundles : throw new PackageRejectedException(problems);
    }

    private static string? TextOf(Dictionary<string, byte[]> files, string path)
    {
        if (!files.TryGetValue(path, out var data))
        {
            return null;
        }

        using var reader = new StreamReader(new MemoryStream(data));
        return reader.ReadToEnd();
    }

    private static Dictionary<string, byte[]> ImagesOf(Dictionary<string, byte[]> files, string root)
    {
        var prefix = $"{root}{ImagesFolder}/";
        return files
            .Where(file => file.Key.StartsWith(prefix, StringComparison.Ordinal))
            .ToDictionary(file => file.Key[prefix.Length..], file => file.Value, StringComparer.Ordinal);
    }

    private async Task<byte[]> UnpackAsync(ZipArchiveEntry entry, long remaining, CancellationToken cancellationToken)
    {
        await using var source = entry.Open();
        using var target = new MemoryStream();
        var buffer = new byte[BufferSize];

        int read;
        while ((read = await source.ReadAsync(buffer, cancellationToken)) > 0)
        {
            if (target.Length + read > remaining)
            {
                throw Rejected($"the archive unpacks to more than {limits.MaxUnpackedBytes} bytes");
            }

            target.Write(buffer, 0, read);
        }

        return target.ToArray();
    }

    private static PackageRejectedException Rejected(string problem) => new([problem]);
}
