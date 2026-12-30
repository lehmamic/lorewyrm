using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Images;
using DmTool.Application.Authorization;
using DmTool.Domain.Images;

namespace DmTool.Application.Images;

public sealed class UploadedImages(IImageStore images, ICurrentUser currentUser)
{
    public async Task<ImageId?> ResolveAsync(Guid? requested, ImageId? current, CancellationToken cancellationToken)
    {
        if (requested is not { } value)
        {
            return null;
        }

        var id = ImageId.From(value);

        if (current == id)
        {
            return id;
        }

        var image = await images.FindInfoAsync(id, cancellationToken);

        return image is not null && image.UploadedBy == currentUser.Id
            ? id
            : throw new ResourceNotFoundException("image");
    }
}
