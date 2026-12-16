using DmTool.Domain.Images;

namespace DmTool.Application.Abstractions.Images;

public interface IImageStore
{
    Task SaveAsync(StoredImage image, CancellationToken cancellationToken);

    Task<StoredImage?> FindAsync(ImageId id, CancellationToken cancellationToken);
}
