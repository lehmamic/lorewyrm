using DmTool.Application.Abstractions.Images;
using DmTool.Domain.Images;
using NodaTime;

namespace DmTool.Application.Cleanup;

public sealed class OrphanedImages(IImageStore images, IUsedImages usedImages, IClock clock)
{
    public static readonly Duration GracePeriod = Duration.FromDays(1);

    internal async Task<IReadOnlyList<StoredImageInfo>> ListAsync(CancellationToken cancellationToken)
    {
        var uploadedBefore = clock.GetCurrentInstant() - GracePeriod;
        var stored = await images.ListAsync(cancellationToken);
        var used = await usedImages.ListAsync(cancellationToken);

        return
        [
            .. stored.Where(image => !used.Contains(image.Id)
                                     && (!image.IsUploadedByUser || image.UploadedAt < uploadedBefore)),
        ];
    }

    internal async Task<IReadOnlySet<ImageId>> ListUsedAsync(CancellationToken cancellationToken) =>
        (await usedImages.ListAsync(cancellationToken)).ToHashSet();
}
