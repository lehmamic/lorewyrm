using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Domain.Authorization;
using DmTool.Domain.Compendium;
using Mediator;

namespace DmTool.Application.Books.Queries.ListCampaignBooks;

public sealed class ListCampaignBooksQueryHandler(
    ICampaignRepository campaigns,
    IBookLicenseRepository licenses,
    IBookUnlockRepository unlocks,
    BookCatalog catalog,
    ICompendiumSourceAccess sourceAccess,
    IAuthorizationPolicy policy,
    ICurrentUser currentUser)
    : IQueryHandler<ListCampaignBooksQuery, IReadOnlyList<CampaignBookResponse>>
{
    public async ValueTask<IReadOnlyList<CampaignBookResponse>> Handle(
        ListCampaignBooksQuery query, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(query.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.View);

        var viewer = currentUser.Id;
        var open = (await sourceAccess.GetForAsync(campaign, SourceScope.Campaign, cancellationToken)).OpenBooks;
        var canUnlock = policy.Can(campaign.Members, CampaignPermission.EditContent);
        var licensed = canUnlock
            ? (await licenses.ListByUsersAsync([viewer], cancellationToken)).Select(license => license.BookId).ToHashSet()
            : [];
        var own = (await unlocks.ListByCampaignAsync(campaign.Id, cancellationToken))
            .Where(unlock => unlock.UnlockedBy == viewer)
            .Select(unlock => unlock.BookId)
            .ToHashSet();

        bool IsUnlockable(BookId book) => canUnlock && (policy.IsAdministrator || licensed.Contains(book));

        return
        [
            .. (await catalog.ListAsync(cancellationToken))
                .Where(book => book.Id.SystemId == campaign.RuleSystemId)
                .Where(book => open.Contains(book.Id) || IsUnlockable(book.Id))
                .Select(book => new CampaignBookResponse(
                    book.Id.Value,
                    book.NameIn(query.Locale),
                    open.Contains(book.Id),
                    licensed.Contains(book.Id) && own.Contains(book.Id),
                    IsUnlockable(book.Id))),
        ];
    }
}
