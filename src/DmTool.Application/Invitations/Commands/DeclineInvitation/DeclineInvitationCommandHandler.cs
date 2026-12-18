using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Invitations.Commands.DeclineInvitation;

[AllowWithoutResourceAuthorization("The caller is not a member yet; InvitationAccess checks the token and the invitee.")]
public sealed class DeclineInvitationCommandHandler(
    InvitationAccess invitations,
    ICampaignRepository campaigns,
    IWorldRepository worlds,
    ICurrentUser currentUser,
    IClock clock)
    : ICommandHandler<DeclineInvitationCommand, string>
{
    public async ValueTask<string> Handle(DeclineInvitationCommand command, CancellationToken cancellationToken)
    {
        var target = await invitations.FindAsync(command.Token, cancellationToken);
        var now = clock.GetCurrentInstant();

        if (target.Campaign is { } campaign)
        {
            campaign.DeclineInvitation(target.Token, currentUser.Id, now);
            await campaigns.UpdateAsync(campaign, cancellationToken);
        }

        if (target.World is { } world)
        {
            world.DeclineInvitation(target.Token, currentUser.Id, now);
            await worlds.UpdateAsync(world, cancellationToken);
        }

        return target.Token.Value;
    }
}
