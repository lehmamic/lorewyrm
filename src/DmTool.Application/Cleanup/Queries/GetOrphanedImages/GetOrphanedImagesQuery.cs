using Mediator;

namespace DmTool.Application.Cleanup.Queries.GetOrphanedImages;

public sealed record GetOrphanedImagesQuery : IQuery<OrphanedImagesResponse>;
