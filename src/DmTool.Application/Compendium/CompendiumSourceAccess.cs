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

        return await AccessToAsync(
            [], order: [], await ListForCallerAsync(scope, isInCampaign: false, cancellationToken), cancellationToken);
    }

    public async Task<SourceAccess> GetForAsync(
        Campaign campaign, SourceScope scope, CancellationToken cancellationToken)
    {
        policy.EnsureCan(campaign.Members, CampaignPermission.View);

        return await AccessToAsync(
            await ListUnlockedAsync(campaign, cancellationToken),
            campaign.BookOrder,
            await ListForCallerAsync(scope, isInCampaign: true, cancellationToken),
            cancellationToken);
    }

    public async Task<SourceAccess> GetForOwnerAsync(
        UserId? owner, Campaign? campaign, CancellationToken cancellationToken) =>
        await AccessToAsync(
            campaign is null ? [] : await ListUnlockedAsync(campaign, cancellationToken),
            campaign?.BookOrder ?? [],
            owner is { } id ? await ListLicensedAsync(id, cancellationToken) : [],
            cancellationToken);

    private async Task<SourceAccess> AccessToAsync(
        IReadOnlyCollection<BookId> unlocked,
        IReadOnlyList<BookId> order,
        IReadOnlyCollection<BookId> callers,
        CancellationToken cancellationToken)
    {
        var open = unlocked.Union(callers).ToHashSet();
        if (open.Count < 2)
        {
            return open.Count == 0 ? SourceAccess.OnlyOpen : new SourceAccess(open);
        }

        var known = (await catalog.ListIncludingRetiredAsync(cancellationToken)).ToDictionary(book => book.Id, book => book.Dated);

        DatedBook Dated(BookId book) => known.GetValueOrDefault(book) ?? DatedBook.WithoutPack(book);

        return new SourceAccess(
        [
            .. BookRanking.InOrder([.. unlocked.Distinct().Select(Dated)], order),
            .. BookRanking.ByDate(callers.Distinct().Except(unlocked).Select(Dated)),
        ]);
    }

    private async Task<BookId[]> ListForCallerAsync(SourceScope scope, bool isInCampaign, CancellationToken cancellationToken)
    {
        if (scope is SourceScope.Campaign || (isInCampaign && scope is not SourceScope.Character))
        {
            return [];
        }

        if (policy.IsAdministrator && scope is not SourceScope.OthersCharacter)
        {
            return [.. (await catalog.ListIncludingRetiredAsync(cancellationToken)).Select(book => book.Id)];
        }

        return scope is SourceScope.Reader ? [] : await ListLicensedAsync(currentUser.Id, cancellationToken);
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
