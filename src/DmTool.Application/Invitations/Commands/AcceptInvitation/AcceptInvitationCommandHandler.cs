using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Invitations.Commands.AcceptInvitation;

[AllowWithoutResourceAuthorization("The caller is not a member yet; InvitationAccess checks the token and the invitee.")]
public sealed class AcceptInvitationCommandHandler(
    InvitationAccess invitations,
    ICampaignRepository campaigns,
    IWorldRepository worlds,
    ICurrentUser currentUser,
    IClock clock)
    : ICommandHandler<AcceptInvitationCommand, InvitationResponse>
{
    public async ValueTask<InvitationResponse> Handle(AcceptInvitationCommand command, CancellationToken cancellationToken)
    {
        var target = await invitations.FindAsync(command.Token, cancellationToken);
        var response = await invitations.DescribeAsync(target, cancellationToken);
        var now = clock.GetCurrentInstant();

        if (target.Campaign is { } campaign)
        {
            campaign.AcceptInvitation(target.Token, currentUser.Id, invitations.VerifiedEmail, now);
            await campaigns.UpdateAsync(campaign, cancellationToken);
        }

        if (target.World is { } world)
        {
            world.AcceptInvitation(target.Token, currentUser.Id, invitations.VerifiedEmail, now);
            await worlds.UpdateAsync(world, cancellationToken);
        }

        return response with { ViewerIsMember = true };
    }
}
