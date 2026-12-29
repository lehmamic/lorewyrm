using DmTool.Application.Abstractions.Mail;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Mail;
using Mediator;
using NodaTime;

namespace DmTool.Application.Sessions.Queries.GetSessionCalendar;

public sealed class GetSessionCalendarQueryHandler(
    ISessionRepository sessions,
    SessionAccess access,
    ISessionLinks links,
    PublicAddress address,
    MailSender sender,
    IAuthorizationPolicy policy,
    IClock clock)
    : IQueryHandler<GetSessionCalendarQuery, string?>
{
    public async ValueTask<string?> Handle(GetSessionCalendarQuery query, CancellationToken cancellationToken)
    {
        var session = await sessions.LoadLiveAsync(query.SessionId, cancellationToken);
        var campaign = await access.AuthorizeViewAsync(session, policy, cancellationToken);
        var link = address.LinkTo(await links.ToSessionAsync(campaign.Id, session.Id, cancellationToken));

        return SessionCalendar.ForDownload(session, campaign, link, sender, clock.GetCurrentInstant());
    }
}
