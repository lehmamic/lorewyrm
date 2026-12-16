using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Campaigns;

namespace DmTool.Application.Campaigns;

internal static class CampaignLoading
{
    public static async Task<Campaign> LoadLiveAsync(
        this ICampaignRepository campaigns, CampaignId id, CancellationToken cancellationToken) =>
        await campaigns.FindByIdAsync(id, cancellationToken) is { IsDeleted: false } campaign
            ? campaign
            : throw new ResourceNotFoundException("campaign");

    public static async Task<Campaign> LoadAsync(
        this ICampaignRepository campaigns, CampaignId id, CancellationToken cancellationToken) =>
        await campaigns.FindByIdAsync(id, cancellationToken) ?? throw new ResourceNotFoundException("campaign");
}
