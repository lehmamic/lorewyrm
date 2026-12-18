using DmTool.Application.Abstractions.Mail;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Mail;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Invitations;
using DmTool.Domain.Worlds;
using Microsoft.Extensions.Logging;

namespace DmTool.Application.Invitations;

public sealed partial class InvitationMailer(
    IMailOutbox outbox, IUserRepository users, PublicAddress address, ILogger<InvitationMailer> logger)
{
    public Task SendAsync(CampaignInvitation invitation, Campaign campaign, string? locale) =>
        SendAsync(
            invitation,
            (invitedBy, link) =>
                InvitationMail.ToCampaign(MailLanguages.From(locale), invitedBy, campaign.Name, invitation.Role, link));

    public Task SendAsync(WorldInvitation invitation, World world, string? locale) =>
        SendAsync(
            invitation,
            (invitedBy, link) => InvitationMail.ToWorld(MailLanguages.From(locale), invitedBy, world.Name, link));

    private async Task SendAsync(Invitation invitation, Func<string?, string, MailContent> compose)
    {
        if (invitation.Invitee.Email is not { } email)
        {
            return;
        }

        // The invitation is already saved, so a disconnected client must not stop its mail
        try
        {
            var inviter = await users.FindByIdAsync(invitation.InvitedBy, CancellationToken.None);
            var content = compose(inviter?.DisplayName, address.LinkTo($"/invitations/{invitation.Token.Value}"));

            await outbox.EnqueueAsync(MailLayout.Render(email, content, address), CancellationToken.None);
        }
        catch (Exception exception)
        {
            LogFailed(logger, exception, invitation.Id.Value);
        }
    }

    [LoggerMessage(Level = LogLevel.Error, Message = "The mail for invitation {InvitationId} could not be queued.")]
    private static partial void LogFailed(ILogger logger, Exception exception, Guid invitationId);
}
