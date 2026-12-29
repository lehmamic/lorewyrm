using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Cleanup.Queries.GetOrphanedImages;

public sealed class GetOrphanedImagesQueryHandler(OrphanedImages orphaned, IAuthorizationPolicy policy)
    : IQueryHandler<GetOrphanedImagesQuery, OrphanedImagesResponse>
{
    public async ValueTask<OrphanedImagesResponse> Handle(
        GetOrphanedImagesQuery query, CancellationToken cancellationToken)
    {
        policy.EnsureAdministrator();

        var images = await orphaned.ListAsync(cancellationToken);
        return new OrphanedImagesResponse(images.Count, images.Sum(image => image.Bytes));
    }
}
