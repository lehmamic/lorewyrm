using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Invitations;
using DmTool.Domain.Notifications;
using DmTool.Domain.Sessions;
using DmTool.Domain.Users;
using Microsoft.Extensions.Logging;
using NodaTime;

namespace DmTool.Application.Sessions;

public sealed partial class SessionNotifier(
    INotificationRepository notifications, ICurrentUser currentUser, IClock clock, ILogger<SessionNotifier> logger)
{
    public async Task NotifyAsync(
        SessionSnapshot before, Session session, Campaign campaign, CancellationToken cancellationToken)
    {
        Notification[] created = [.. Create(before, session, campaign)];

        if (created.Length == 0)
        {
            return;
        }

        try
        {
            await notifications.AddAsync(created, cancellationToken);
        }
        catch (Exception exception) when (exception is not OperationCanceledException)
        {
            LogFailed(logger, exception, session.Id.Value);
        }
    }

    private IEnumerable<Notification> Create(SessionSnapshot before, Session session, Campaign campaign)
    {
        var members = campaign.Members;

        if (session.Status == SessionStatus.DatePoll && before.Status != SessionStatus.DatePoll)
        {
            var isCancelUndone = before.PollCancelledAt is { } cancelledAt
                                 && MembershipLimits.CanUndo(cancelledAt, clock.GetCurrentInstant())
                                 && session.Proposals.All(proposal => before.ProposalIds.Contains(proposal.Id));

            return isCancelUndone ? [] : For(members.Players, NotificationKind.PollOpened, session, date: null);
        }

        if (session.Status == SessionStatus.Scheduled && session.Date is { } date && date != before.Date)
        {
            return For(members.Roles.Keys, NotificationKind.DateFixed, session, date);
        }

        return session.LiveProposals
            .Where(proposal => proposal.ProposedBy is not null && !before.ProposalIds.Contains(proposal.Id))
            .SelectMany(proposal => For(members.GameMasters, NotificationKind.DateProposed, session, proposal.Date));
    }

    private IEnumerable<Notification> For(
        IEnumerable<UserId> recipients, NotificationKind kind, Session session, LocalDateTime? date)
    {
        var now = clock.GetCurrentInstant();

        return recipients
            .Where(recipient => recipient != currentUser.Id)
            .Select(recipient => Notification.Create(recipient, kind, session, currentUser.Id, date, now));
    }

    [LoggerMessage(Level = LogLevel.Error, Message = "The notifications for session {SessionId} could not be saved.")]
    private static partial void LogFailed(ILogger logger, Exception exception, Guid sessionId);
}
