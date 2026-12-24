using DmTool.Domain.Images;

namespace DmTool.Domain.Characters;

public sealed record CharacterImages(ImageId? AvatarImageId, ImageId? CoverImageId)
{
    public static CharacterImages None { get; } = new(null, null);
}
