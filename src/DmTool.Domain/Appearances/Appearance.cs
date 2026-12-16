using DmTool.Domain.Images;

namespace DmTool.Domain.Appearances;

public sealed record Appearance(AppearanceColor Color, ImageId? CoverImageId)
{
    public static Appearance Default { get; } = new(AppearanceColor.Indigo, null);

    public AppearanceColor Color { get; } =
        Enum.IsDefined(Color) ? Color : throw new DomainException("The colour is not known.");
}
