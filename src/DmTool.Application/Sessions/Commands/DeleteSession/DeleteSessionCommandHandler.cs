using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Sessions;
using Mediator;
using NodaTime;

namespace DmTool.Application.Sessions.Commands.DeleteSession;

public sealed class DeleteSessionCommandHandler(
    ISessionRepository sessions,
    SessionAccess access,
    SessionNotifier notifier,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<DeleteSessionCommand, SessionId>
{
    public async ValueTask<SessionId> Handle(DeleteSessionCommand command, CancellationToken cancellationToken)
    {
        var session = await sessions.LoadLiveAsync(command.SessionId, cancellationToken);
        var campaign = await access.AuthorizeEditAsync(session, policy, cancellationToken);

        var before = SessionSnapshot.Of(session);
        session.Delete(clock.GetCurrentInstant());
        await sessions.UpdateAsync(session, cancellationToken);
        await notifier.NotifyAsync(before, session, campaign);

        return session.Id;
    }
}
