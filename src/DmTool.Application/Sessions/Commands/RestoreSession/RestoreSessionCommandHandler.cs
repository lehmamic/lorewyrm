using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Sessions.Commands.RestoreSession;

public sealed class RestoreSessionCommandHandler(
    ISessionRepository sessions,
    SessionAccess access,
    SessionResponses responses,
    SessionNotifier notifier,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<RestoreSessionCommand, SessionResponse>
{
    public async ValueTask<SessionResponse> Handle(RestoreSessionCommand command, CancellationToken cancellationToken)
    {
        var session = await sessions.LoadAsync(command.SessionId, cancellationToken);
        var campaign = await access.AuthorizeEditAsync(session, policy, cancellationToken);

        var before = SessionSnapshot.Of(session);
        var deletedAt = session.DeletedAt;
        session.Restore(clock.GetCurrentInstant());
        await sessions.UpdateAsync(session, cancellationToken);
        await notifier.NotifyAsync(before, session, campaign, deletedAt);

        return await responses.CreateAsync(session, campaign, cancellationToken);
    }
}
