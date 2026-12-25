using DmTool.Application.Characters;

namespace DmTool.Server.GraphQL.Characters;

[GraphQLName("CharacterImages")]
public sealed record CharacterImagesModel(string? AvatarImageId, string? CoverImageId)
{
    public static CharacterImagesModel From(CharacterImagesResponse images) =>
        new(images.AvatarImageId?.ToString(), images.CoverImageId?.ToString());
}
