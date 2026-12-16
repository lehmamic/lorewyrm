using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Images;
using DmTool.Application.Authorization;
using DmTool.Domain.Appearances;
using DmTool.Domain.Images;

namespace DmTool.Application.Appearances;

public sealed class CoverImages(IImageStore images, ICurrentUser currentUser)
{
    public async Task<Appearance> ToAppearanceAsync(
        AppearanceData data, Appearance? current, CancellationToken cancellationToken)
    {
        if (data.CoverImageId is not { } requested)
        {
            return new Appearance(data.Color, null);
        }

        var id = ImageId.From(requested);

        if (current?.CoverImageId == id)
        {
            return new Appearance(data.Color, id);
        }

        var image = await images.FindAsync(id, cancellationToken);

        if (image is null || image.UploadedBy != currentUser.Id)
        {
            throw new ResourceNotFoundException("image");
        }

        return new Appearance(data.Color, id);
    }
}
