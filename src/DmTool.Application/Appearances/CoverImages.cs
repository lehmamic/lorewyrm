using DmTool.Application.Images;
using DmTool.Domain.Appearances;

namespace DmTool.Application.Appearances;

public sealed class CoverImages(UploadedImages images)
{
    public async Task<Appearance> ToAppearanceAsync(
        AppearanceData data, Appearance? current, CancellationToken cancellationToken) =>
        new(data.Color, await images.ResolveAsync(data.CoverImageId, current?.CoverImageId, cancellationToken));
}
