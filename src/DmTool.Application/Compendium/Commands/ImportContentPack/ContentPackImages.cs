using System.Security.Cryptography;
using DmTool.Application.Abstractions.Images;
using DmTool.Application.Exceptions;
using DmTool.Application.Images;
using DmTool.Domain.Images;
using NodaTime;

namespace DmTool.Application.Compendium.Commands.ImportContentPack;

internal sealed class ContentPackImages(IReadOnlyDictionary<string, byte[]> files, Instant now, List<string> problems)
{
    private readonly Dictionary<ImageId, StoredImage> _stored = [];
    private readonly Dictionary<string, (ImageId Id, string Hash)> _read = new(StringComparer.Ordinal);

    public IReadOnlyDictionary<ImageId, StoredImage> Stored => _stored;

    public IEnumerable<string> Hashes =>
        _read.OrderBy(image => image.Key, StringComparer.Ordinal).Select(image => $"{image.Key}={image.Value.Hash}");

    public (ImageId Id, string Hash)? Read(string where, string file)
    {
        if (_read.TryGetValue(file, out var known))
        {
            return known;
        }

        if (!files.TryGetValue(file, out var data))
        {
            problems.Add($"{where}: the image {file} is missing in the images folder");
            return null;
        }

        var contentType = Path.GetExtension(file) switch
        {
            ".png" => ImageFormat.Png,
            ".webp" => ImageFormat.Webp,
            _ => ImageFormat.Jpeg,
        };

        try
        {
            ImageFormat.EnsureValid(contentType, data);
        }
        catch (InvalidInputException exception)
        {
            problems.Add($"{where}: the image {file} is invalid ({exception.Message})");
            return null;
        }

        var hash = Convert.ToHexStringLower(SHA256.HashData(data));
        var id = ImageId.From(DeterministicGuid(hash));
        _stored.TryAdd(id, new StoredImage(id, contentType, data, null, now));
        return _read[file] = (id, hash);
    }

    private static Guid DeterministicGuid(string hash)
    {
        var bytes = Convert.FromHexString(hash[..32]);
        bytes[7] = (byte)((bytes[7] & 0x0F) | 0x80);
        bytes[8] = (byte)((bytes[8] & 0x3F) | 0x80);
        return new Guid(bytes, bigEndian: true);
    }
}
