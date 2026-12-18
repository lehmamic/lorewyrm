using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Application.Worlds;
using DmTool.Domain.Authorization;
using Mediator;

namespace DmTool.Application.Books.Commands.LockCampaignBook;

public sealed class LockCampaignBookCommandHandler(
    ICampaignRepository campaigns,
    IWorldRepository worlds,
    IBookUnlockRepository unlocks,
    IAuthorizationPolicy policy,
    ICurrentUser currentUser)
    : ICommandHandler<LockCampaignBookCommand, CampaignResponse>
{
    public async ValueTask<CampaignResponse> Handle(LockCampaignBookCommand command, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(command.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.EditContent);

        await unlocks.RemoveAsync(
            campaign.Id, BookCatalog.Parse(command.BookId), currentUser.Id, cancellationToken);

        return campaign.ToResponse(await worlds.LoadAsync(campaign.WorldId, cancellationToken), policy);
    }
}
