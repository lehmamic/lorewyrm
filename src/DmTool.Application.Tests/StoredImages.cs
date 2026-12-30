using DmTool.Application.Abstractions.Images;
using NSubstitute;

namespace DmTool.Application.Tests;

internal static class StoredImages
{
    public static void Holds(this IImageStore images, StoredImage image)
    {
        images.FindAsync(image.Id, Arg.Any<CancellationToken>()).Returns(image);
        images.FindInfoAsync(image.Id, Arg.Any<CancellationToken>())
            .Returns(new StoredImageInfo(image.Id, image.ContentType, image.UploadedBy, image.UploadedAt, image.Data.Length));
    }
}
