using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Images;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Authorization;
using DmTool.Domain.Images;
using Mediator;

namespace DmTool.Application.Images.Queries.GetImage;

public sealed class GetImageQueryHandler(
    IImageStore images,
    IWorldRepository worlds,
    ICampaignRepository campaigns,
    ICompendiumRepository compendium,
    ICompendiumSourceAccess sourceAccess,
    ICurrentUser currentUser,
    IAuthorizationPolicy policy)
    : IQueryHandler<GetImageQuery, ImageContentResponse>
{
    public async ValueTask<ImageContentResponse> Handle(GetImageQuery query, CancellationToken cancellationToken)
    {
        var image = await images.FindAsync(query.ImageId, cancellationToken)
                    ?? throw new ResourceNotFoundException("image");

        var visible = image.UploadedBy is null
            ? await IsShownInTheCompendiumAsync(image.Id, cancellationToken)
            : image.UploadedBy == currentUser.Id || await IsVisibleAsync(image.Id, cancellationToken);

        if (!visible)
        {
            throw new ResourceNotFoundException("image");
        }

        return new ImageContentResponse(image.ContentType, image.Data);
    }

    private async Task<bool> IsShownInTheCompendiumAsync(ImageId id, CancellationToken cancellationToken)
    {
        var entries = await compendium.ListByImageAsync(id, cancellationToken);
        if (entries.Count == 0)
        {
            return false;
        }

        var access = await sourceAccess.GetAsync(cancellationToken);
        return entries.Any(entry => entry.ShowsImage(access));
    }

    private async Task<bool> IsVisibleAsync(ImageId id, CancellationToken cancellationToken)
    {
        var usedByCampaigns = await campaigns.ListByCoverImageAsync(id, cancellationToken);

        if (usedByCampaigns.Any(campaign => policy.Can(campaign.Members, CampaignPermission.View)))
        {
            return true;
        }

        foreach (var world in await worlds.ListByCoverImageAsync(id, cancellationToken))
        {
            if (policy.Can(world.Members, WorldPermission.View))
            {
                return true;
            }

            var inWorld = await campaigns.ListByWorldAsync(world.Id, cancellationToken);

            if (inWorld.Any(campaign => policy.Can(campaign.Members, CampaignPermission.View)))
            {
                return true;
            }
        }

        return false;
    }
}
