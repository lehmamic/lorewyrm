using DmTool.Application.Abstractions.Mail;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Mail;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Sessions;
using DmTool.Domain.Users;
using Microsoft.Extensions.Logging;
using NodaTime;

namespace DmTool.Application.Sessions;

public sealed partial class SessionMailer(
    ISessionMailQueue queue,
    ISessionRepository sessions,
    ICampaignRepository campaigns,
    IUserRepository users,
    IUserPreferencesRepository preferences,
    IMailOutbox outbox,
    ISessionLinks links,
    PublicAddress address,
    MailSender sender,
    IClock clock,
    ILogger<SessionMailer> logger)
{
    public const string SettingsPath = "/settings/notifications";

    public static readonly Duration Lease = Duration.FromMinutes(5);

    // Tells whether there was a due mail, so that the caller asks for the next one
    public async Task<bool> SendNextDueAsync(CancellationToken cancellationToken)
    {
        if (await queue.ClaimDueAsync(Lease, cancellationToken) is not { } pending)
        {
            return false;
        }

        try
        {
            await SendAsync(pending, cancellationToken);
        }
        catch (Exception exception) when (!cancellationToken.IsCancellationRequested)
        {
            LogFailed(logger, exception, pending.SessionId.Value);
        }

        return true;
    }

    private async Task SendAsync(PendingSessionMail pending, CancellationToken cancellationToken)
    {
        if (await sessions.FindByIdAsync(pending.SessionId, cancellationToken) is not { } session)
        {
            await queue.RemoveAsync(pending.SessionId, pending.RecipientId, cancellationToken);
            return;
        }

        var current = SessionSnapshot.Of(session);

        if (SessionNews.Between(pending.Before, current, clock.GetCurrentInstant()) is { } news
            && await ComposeAsync(pending.RecipientId, session, news, cancellationToken) is { } mail)
        {
            await outbox.EnqueueAsync(mail, cancellationToken);
        }

        // Not cancelled on shutdown, otherwise the queued mail would be written again
        await queue.SettleAsync(pending, current, CancellationToken.None);
    }

    private async Task<MailMessage?> ComposeAsync(
        UserId recipient, Session session, SessionNews news, CancellationToken cancellationToken)
    {
        if (await campaigns.FindByIdAsync(session.CampaignId, cancellationToken) is not { IsDeleted: false } campaign
            || !campaign.Members.IsMember(recipient)
            || (await users.FindByIdAsync(recipient, cancellationToken))?.Email is not { } email)
        {
            return null;
        }

        var wishes = await preferences.FindAsync(recipient, cancellationToken) ?? UserPreferences.For(recipient);

        if (wishes.MutedMails.Contains(news.Kind))
        {
            return null;
        }

        var link = address.LinkTo(await PathToAsync(session, campaign, cancellationToken));
        var content = SessionMail.Compose(
            MailLanguages.From(wishes.Locale),
            news,
            session.Title,
            campaign.Name,
            session.IsDeleted,
            link,
            address.LinkTo(SettingsPath));

        var calendar = SessionCalendar.ForMail(
            news, session, campaign, link, sender, email, clock.GetCurrentInstant());

        return MailLayout.Render(email, content, address, calendar);
    }

    private ValueTask<string> PathToAsync(Session session, Campaign campaign, CancellationToken cancellationToken) =>
        session.IsDeleted
            ? links.ToSessionsAsync(campaign.Id, cancellationToken)
            : links.ToSessionAsync(campaign.Id, session.Id, cancellationToken);

    [LoggerMessage(
        Level = LogLevel.Error, Message = "A mail for session {SessionId} could not be written; it is tried again when its lease has expired.")]
    private static partial void LogFailed(ILogger logger, Exception exception, Guid sessionId);
}
