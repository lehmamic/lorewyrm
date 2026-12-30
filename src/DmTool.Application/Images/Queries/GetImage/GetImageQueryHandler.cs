using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Images;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Books;
using DmTool.Application.Characters;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.Images;
using Mediator;

namespace DmTool.Application.Images.Queries.GetImage;

public sealed class GetImageQueryHandler(
    IImageStore images,
    IWorldRepository worlds,
    ICampaignRepository campaigns,
    ICharacterRepository characters,
    CharacterAccess characterAccess,
    ICompendiumRepository compendium,
    IBookContentRepository books,
    BookCatalog catalog,
    ICompendiumSourceAccess sourceAccess,
    ICurrentUser currentUser,
    IAuthorizationPolicy policy)
    : IQueryHandler<GetImageQuery, ImageContentResponse>
{
    public async ValueTask<ImageContentResponse> Handle(GetImageQuery query, CancellationToken cancellationToken)
    {
        var image = await images.FindInfoAsync(query.ImageId, cancellationToken)
                    ?? throw new ResourceNotFoundException("image");

        if (image.UploadedBy is null)
        {
            var needsLicense = await NeedsLicenseAsync(image.Id, query.CampaignId, cancellationToken);
            return await ReadAsync(image, query.ReaderHasIt, needsLicense, cancellationToken);
        }

        if (image.UploadedBy != currentUser.Id && !await IsVisibleAsync(image.Id, cancellationToken))
        {
            throw new ResourceNotFoundException("image");
        }

        return await ReadAsync(image, query.ReaderHasIt, needsLicense: false, cancellationToken);
    }

    private async Task<ImageContentResponse> ReadAsync(
        StoredImageInfo image, bool readerHasIt, bool needsLicense, CancellationToken cancellationToken)
    {
        if (readerHasIt)
        {
            return new ImageContentResponse(image.ContentType, Data: null, needsLicense);
        }

        var stored = await images.FindAsync(image.Id, cancellationToken) ?? throw new ResourceNotFoundException("image");
        return new ImageContentResponse(stored.ContentType, stored.Data, needsLicense);
    }

    private async Task<bool> NeedsLicenseAsync(ImageId id, CampaignId? campaignId, CancellationToken cancellationToken)
    {
        var entries = await compendium.ListByImageAsync(id, cancellationToken);
        var sections = await books.ListByImageAsync(id, cancellationToken);

        bool IsShown(SourceAccess access) =>
            entries.Any(entry => entry.ShowsImage(id, access)) || sections.Any(section => section.IsOpen(access));

        if (IsShown(SourceAccess.OnlyOpen))
        {
            return false;
        }

        var covered = await catalog.ListSourcesWithCoverAsync(id, cancellationToken);

        bool IsCoverShown(SourceAccess access) => covered.Any(source => access.IsUnlocked(source.BookId, source.Kind));

        if (IsCoverShown(SourceAccess.OnlyOpen))
        {
            return false;
        }

        // A cover is for who may read the book here, which is narrower than what a character may use.
        var isShown = IsShown(await sourceAccess.GetAsync(campaignId, SourceScope.Character, cancellationToken))
            || (covered.Count > 0
                && IsCoverShown(await sourceAccess.GetAsync(campaignId, SourceScope.Reader, cancellationToken)));

        return isShown
            ? true
            : throw new ResourceNotFoundException("image");
    }

    private async Task<bool> IsVisibleAsync(ImageId id, CancellationToken cancellationToken)
    {
        var usedByCampaigns = await campaigns.ListByCoverImageAsync(id, cancellationToken);

        if (usedByCampaigns.Any(campaign => policy.Can(campaign.Members, CampaignPermission.View)))
        {
            return true;
        }

        if (await IsShownByCharacterAsync(id, cancellationToken))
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

    private async Task<bool> IsShownByCharacterAsync(ImageId id, CancellationToken cancellationToken)
    {
        foreach (var character in await characters.ListByImageAsync(id, cancellationToken))
        {
            var campaign = character.CampaignId is { } campaignId
                ? await campaigns.FindByIdAsync(campaignId, cancellationToken)
                : null;

            if (characterAccess.CanRead(character, campaign, policy))
            {
                return true;
            }
        }

        return false;
    }
}
