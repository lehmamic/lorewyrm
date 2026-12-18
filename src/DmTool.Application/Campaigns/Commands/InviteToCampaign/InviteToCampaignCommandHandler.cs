using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Invitations;
using DmTool.Application.Worlds;
using DmTool.Domain.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Campaigns.Commands.InviteToCampaign;

public sealed class InviteToCampaignCommandHandler(
    ICampaignRepository campaigns,
    IWorldRepository worlds,
    Invitees invitees,
    InvitationMailer mailer,
    ICurrentUser currentUser,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<InviteToCampaignCommand, CampaignResponse>
{
    public async ValueTask<CampaignResponse> Handle(InviteToCampaignCommand command, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(command.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.ManageMembers);

        var invitee = await invitees.ResolveAsync(command.Invitee, [.. campaign.Members.Roles.Keys], cancellationToken);
        var invitation = campaign.Invite(invitee, command.Role, currentUser.Id, clock.GetCurrentInstant());
        await campaigns.UpdateAsync(campaign, cancellationToken);
        await mailer.SendAsync(invitation, campaign, command.Locale, cancellationToken);

        return campaign.ToResponse(await worlds.LoadAsync(campaign.WorldId, cancellationToken), policy);
    }
}
