using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;

namespace DmTool.Application.Compendium;

internal sealed class CompendiumSourceAccess(
    ICampaignRepository campaigns,
    IBookUnlockRepository unlocks,
    IBookLicenseRepository licenses,
    IAuthorizationPolicy policy,
    ICurrentUser currentUser)
    : ICompendiumSourceAccess
{
    public async Task<SourceAccess> GetAsync(
        CampaignId? campaignId, bool includeOwnBooks, CancellationToken cancellationToken)
    {
        if (campaignId is { } id)
        {
            return await GetForAsync(await campaigns.LoadLiveAsync(id, cancellationToken), includeOwnBooks, cancellationToken);
        }

        return AccessTo(includeOwnBooks ? await ListOwnAsync(cancellationToken) : []);
    }

    public async Task<SourceAccess> GetForAsync(
        Campaign campaign, bool includeOwnBooks, CancellationToken cancellationToken)
    {
        policy.EnsureCan(campaign.Members, CampaignPermission.View);

        var unlocked = await ListUnlockedAsync(campaign, cancellationToken);
        return AccessTo(includeOwnBooks ? [.. unlocked, .. await ListOwnAsync(cancellationToken)] : unlocked);
    }

    private static SourceAccess AccessTo(IReadOnlyCollection<BookId> books) =>
        books.Count == 0 ? SourceAccess.OnlyOpen : new SourceAccess(books.ToHashSet());

    private async Task<BookId[]> ListOwnAsync(CancellationToken cancellationToken) =>
        [.. (await licenses.ListByUsersAsync([currentUser.Id], cancellationToken)).Select(license => license.BookId)];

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
