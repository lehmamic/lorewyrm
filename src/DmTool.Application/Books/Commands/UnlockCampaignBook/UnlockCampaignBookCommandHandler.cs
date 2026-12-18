using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Application.Worlds;
using DmTool.Domain;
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
        var owned = await licenses.ListByUsersAsync([currentUser.Id], cancellationToken);
        if (owned.All(license => license.BookId != book))
        {
            throw new DomainException("This book is not assigned to you.");
        }

        await unlocks.AddAsync(
            BookUnlock.Create(campaign, book, currentUser.Id, clock.GetCurrentInstant()), cancellationToken);

        return campaign.ToResponse(await worlds.LoadAsync(campaign.WorldId, cancellationToken), policy);
    }
}
