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
    public Task SendAsync(
        CampaignInvitation invitation, Campaign campaign, string? locale, CancellationToken cancellationToken) =>
        SendAsync(
            invitation,
            (invitedBy, link) =>
                InvitationMail.ToCampaign(MailLanguages.From(locale), invitedBy, campaign.Name, invitation.Role, link),
            cancellationToken);

    public Task SendAsync(WorldInvitation invitation, World world, string? locale, CancellationToken cancellationToken) =>
        SendAsync(
            invitation,
            (invitedBy, link) => InvitationMail.ToWorld(MailLanguages.From(locale), invitedBy, world.Name, link),
            cancellationToken);

    private async Task SendAsync(
        Invitation invitation, Func<string?, string, MailContent> compose, CancellationToken cancellationToken)
    {
        if (invitation.Invitee.Email is not { } email)
        {
            return;
        }

        try
        {
            var inviter = await users.FindByIdAsync(invitation.InvitedBy, cancellationToken);
            var content = compose(inviter?.DisplayName, address.LinkTo($"/invitations/{invitation.Token.Value}"));

            await outbox.EnqueueAsync(MailLayout.Render(email, content, address), cancellationToken);
        }
        catch (Exception exception) when (exception is not OperationCanceledException)
        {
            LogFailed(logger, exception, invitation.Id.Value);
        }
    }

    [LoggerMessage(Level = LogLevel.Error, Message = "The mail for invitation {InvitationId} could not be queued.")]
    private static partial void LogFailed(ILogger logger, Exception exception, Guid invitationId);
}
