using DmTool.Application.Cleanup.Queries.GetOrphanedImages;

namespace DmTool.Server.GraphQL.Cleanup;

[GraphQLName("OrphanedImages")]
public sealed record OrphanedImagesModel(int Count, long Bytes)
{
    public static OrphanedImagesModel From(OrphanedImagesResponse images) => new(images.Count, images.Bytes);
}
