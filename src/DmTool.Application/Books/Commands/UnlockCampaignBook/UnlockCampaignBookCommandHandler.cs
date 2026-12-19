using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Application.Worlds;
using DmTool.Domain.Authorization;
using DmTool.Domain.Compendium;
using Mediator;
using NodaTime;

namespace DmTool.Application.Books.Commands.UnlockCampaignBook;

public sealed class UnlockCampaignBookCommandHandler(
    ICampaignRepository campaigns,
    IWorldRepository worlds,
    IBookLicenseRepository licenses,
    IBookUnlockRepository unlocks,
    BookCatalog catalog,
    IAuthorizationPolicy policy,
    ICurrentUser currentUser,
    IClock clock)
    : ICommandHandler<UnlockCampaignBookCommand, CampaignResponse>
{
    public async ValueTask<CampaignResponse> Handle(UnlockCampaignBookCommand command, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(command.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.EditContent);

        var book = BookCatalog.Parse(command.BookId);
        var now = clock.GetCurrentInstant();
        var owned = await licenses.ListByUsersAsync([currentUser.Id], cancellationToken);
        BookLicense? added = null;

        if (policy.IsAdministrator && owned.All(license => license.BookId != book))
        {
            await catalog.EnsureKnownAsync(book, cancellationToken);
            added = BookLicense.Assign(currentUser.Id, book, currentUser.Id, now);
        }

        var unlock = BookUnlock.Create(
            campaign, book, currentUser.Id, added is null ? owned : [.. owned, added], now);

        if (added is not null)
        {
            await licenses.AddAsync(added, cancellationToken);
        }

        await unlocks.AddAsync(unlock, cancellationToken);

        return campaign.ToResponse(await worlds.LoadAsync(campaign.WorldId, cancellationToken), policy);
    }
}
