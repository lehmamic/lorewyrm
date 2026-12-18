using DmTool.Application.Abstractions.Compendium;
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
    IAuthorizationPolicy policy)
    : ICompendiumSourceAccess
{
    public async Task<SourceAccess> GetAsync(CampaignId? campaignId, CancellationToken cancellationToken) =>
        campaignId is { } id
            ? await GetForAsync(await campaigns.LoadLiveAsync(id, cancellationToken), cancellationToken)
            : SourceAccess.OnlyOpen;

    public async Task<SourceAccess> GetForAsync(Campaign campaign, CancellationToken cancellationToken)
    {
        policy.EnsureCan(campaign.Members, CampaignPermission.View);

        var applying = (await unlocks.ListByCampaignAsync(campaign.Id, cancellationToken))
            .Where(unlock => unlock.AppliesTo(campaign))
            .ToArray();
        if (applying.Length == 0)
        {
            return SourceAccess.OnlyOpen;
        }

        var owners = applying.Select(unlock => unlock.UnlockedBy).Distinct().ToArray();
        var owned = (await licenses.ListByUsersAsync(owners, cancellationToken))
            .Select(license => (license.UserId, license.BookId))
            .ToHashSet();

        return new SourceAccess(
            applying
                .Where(unlock => owned.Contains((unlock.UnlockedBy, unlock.BookId)))
                .Select(unlock => unlock.BookId)
                .ToHashSet());
    }
}
