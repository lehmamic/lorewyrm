using DmTool.Domain.Images;

namespace DmTool.Application.Abstractions.Images;

public interface IUsedImages
{
    Task<IReadOnlySet<ImageId>> ListAsync(CancellationToken cancellationToken);
}
