using DmTool.Domain.Appearances;
using DmTool.Domain.Images;

namespace DmTool.Infrastructure.Persistence.Appearances;

internal sealed record AppearanceDocument(AppearanceColor Color, ImageId? CoverImageId)
{
    public static AppearanceDocument From(Appearance appearance) => new(appearance.Color, appearance.CoverImageId);

    public Appearance ToAppearance() => new(Color, CoverImageId);
}
