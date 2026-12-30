using DmTool.Domain.Images;
using NodaTime;

namespace DmTool.Application.Abstractions.Images;

public interface IImageStore
{
    Task SaveAsync(StoredImage image, CancellationToken cancellationToken);

    Task<StoredImage?> FindAsync(ImageId id, CancellationToken cancellationToken);

    Task<StoredImageInfo?> FindInfoAsync(ImageId id, CancellationToken cancellationToken);

    Task<bool> ExistsAsync(ImageId id, CancellationToken cancellationToken);

    Task<IReadOnlyList<StoredImageInfo>> ListAsync(CancellationToken cancellationToken);

    Task DeleteAsync(IReadOnlyCollection<ImageId> ids, Instant expiresAt, CancellationToken cancellationToken);

    Task RestoreAsync(IReadOnlyCollection<ImageId> ids, CancellationToken cancellationToken);
}
