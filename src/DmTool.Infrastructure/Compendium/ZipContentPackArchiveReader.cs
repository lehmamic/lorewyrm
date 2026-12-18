using System.IO.Compression;
using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Compendium.Commands.ImportContentPack;

namespace DmTool.Infrastructure.Compendium;

internal sealed class ZipContentPackArchiveReader(ContentPackArchiveLimits limits) : IContentPackArchiveReader
{
    private const string PackFile = "pack.json";
    private const string ImagesPrefix = "images/";
    private const int BufferSize = 81_920;

    public async Task<ContentPackBundle> ReadAsync(Stream archive, CancellationToken cancellationToken)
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

    private async Task<ContentPackBundle> ReadAsync(ZipArchive zip, CancellationToken cancellationToken)
    {
        if (zip.Entries.Count > limits.MaxEntries)
        {
            throw Rejected($"the archive has more than {limits.MaxEntries} entries");
        }

        var remaining = limits.MaxUnpackedBytes;
        string? pack = null;
        var images = new Dictionary<string, byte[]>(StringComparer.Ordinal);

        foreach (var entry in zip.Entries)
        {
            var image = ImageName(entry.FullName);
            if (entry.FullName != PackFile && image is null)
            {
                continue;
            }

            if (image is null ? pack is not null : images.ContainsKey(image))
            {
                throw Rejected($"the archive contains {entry.FullName} twice");
            }

            var data = await UnpackAsync(entry, remaining, cancellationToken);
            remaining -= data.Length;

            if (image is null)
            {
                using var reader = new StreamReader(new MemoryStream(data));
                pack = await reader.ReadToEndAsync(cancellationToken);
            }
            else
            {
                images[image] = data;
            }
        }

        return pack is null
            ? throw Rejected($"the archive has no {PackFile} at its root")
            : new ContentPackBundle(PackFile, pack, images);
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

    private static string? ImageName(string path)
    {
        if (!path.StartsWith(ImagesPrefix, StringComparison.Ordinal))
        {
            return null;
        }

        var name = path[ImagesPrefix.Length..];
        return name.Length == 0 || name.Contains('/', StringComparison.Ordinal) ? null : name;
    }

    private static ContentPackRejectedException Rejected(string problem) => new([problem]);
}
