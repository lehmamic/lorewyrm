using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Books;
using DmTool.Application.Campaigns;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.Users;

namespace DmTool.Application.Compendium;

internal sealed class CompendiumSourceAccess(
    ICampaignRepository campaigns,
    IBookUnlockRepository unlocks,
    IBookLicenseRepository licenses,
    BookCatalog catalog,
    IAuthorizationPolicy policy,
    ICurrentUser currentUser)
    : ICompendiumSourceAccess
{
    public async Task<SourceAccess> GetAsync(
        CampaignId? campaignId, SourceScope scope, CancellationToken cancellationToken)
    {
        if (campaignId is { } id)
        {
            return await GetForAsync(await campaigns.LoadLiveAsync(id, cancellationToken), scope, cancellationToken);
        }

        return AccessTo(await ListForCallerAsync(scope, cancellationToken));
    }

    public async Task<SourceAccess> GetForAsync(
        Campaign campaign, SourceScope scope, CancellationToken cancellationToken)
    {
        policy.EnsureCan(campaign.Members, CampaignPermission.View);

        return AccessTo(
        [
            .. await ListUnlockedAsync(campaign, cancellationToken),
            .. await ListForCallerAsync(scope, cancellationToken),
        ]);
    }

    public async Task<SourceAccess> GetForOwnerAsync(
        UserId? owner, Campaign? campaign, CancellationToken cancellationToken) =>
        AccessTo(
        [
            .. campaign is null ? [] : await ListUnlockedAsync(campaign, cancellationToken),
            .. owner is { } id ? await ListLicensedAsync(id, cancellationToken) : [],
        ]);

    private static SourceAccess AccessTo(IReadOnlyCollection<BookId> books) =>
        books.Count == 0 ? SourceAccess.OnlyOpen : new SourceAccess(books.ToHashSet());

    private async Task<BookId[]> ListForCallerAsync(SourceScope scope, CancellationToken cancellationToken)
    {
        if (scope is SourceScope.Campaign)
        {
            return [];
        }

        if (policy.IsAdministrator && scope is not SourceScope.OthersCharacter)
        {
            return [.. (await catalog.ListIncludingRetiredAsync(cancellationToken)).Select(book => book.Id)];
        }

        return scope is SourceScope.Character or SourceScope.OthersCharacter ? await ListLicensedAsync(currentUser.Id, cancellationToken) : [];
    }

    private async Task<BookId[]> ListLicensedAsync(UserId owner, CancellationToken cancellationToken) =>
        [.. (await licenses.ListByUsersAsync([owner], cancellationToken)).Select(license => license.BookId)];

    private async Task<BookId[]> ListUnlockedAsync(Campaign campaign, CancellationToken cancellationToken)
    {
        var applying = (await unlocks.ListByCampaignAsync(campaign.Id, cancellationToken))
            .Where(unlock => unlock.AppliesTo(campaign))
            .ToArray();
        if (applying.Length == 0)
        {
            return [];
        }

        var owners = applying.Select(unlock => unlock.UnlockedBy).Distinct().ToArray();
        var owned = (await licenses.ListByUsersAsync(owners, cancellationToken))
            .Select(license => (license.UserId, license.BookId))
            .ToHashSet();

        return
        [
            .. applying
                .Where(unlock => owned.Contains((unlock.UnlockedBy, unlock.BookId)))
                .Select(unlock => unlock.BookId),
        ];
    }
}
