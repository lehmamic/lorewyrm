using DmTool.Application.Exceptions;

namespace DmTool.Application.Images;

internal static class ImageFormat
{
    public const int MaxBytes = 2 * 1024 * 1024;

    public const string Jpeg = "image/jpeg";
    public const string Png = "image/png";
    public const string Webp = "image/webp";

    public static void EnsureValid(string contentType, byte[] data)
    {
        if (data.Length == 0)
        {
            throw new InvalidInputException("The image is empty.");
        }

        if (data.Length > MaxBytes)
        {
            throw new InvalidInputException($"An image must not exceed {MaxBytes / (1024 * 1024)} MB.");
        }

        var matches = contentType switch
        {
            Jpeg => StartsWith(data, 0xFF, 0xD8, 0xFF),
            Png => StartsWith(data, 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A),
            Webp => data.Length >= 12 && StartsWith(data, 0x52, 0x49, 0x46, 0x46) && data[8] == 0x57 && data[9] == 0x45
                    && data[10] == 0x42 && data[11] == 0x50,
            _ => throw new InvalidInputException("Only JPEG, PNG and WebP images are supported."),
        };

        if (!matches)
        {
            throw new InvalidInputException("The image content does not match its type.");
        }
    }

    private static bool StartsWith(byte[] data, params byte[] prefix) =>
        data.Length >= prefix.Length && data.AsSpan(0, prefix.Length).SequenceEqual(prefix);
}
