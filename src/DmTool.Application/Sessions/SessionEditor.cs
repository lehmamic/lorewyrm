using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Sessions;
using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Application.Sessions;

public sealed class SessionEditor(
    ISessionRepository sessions,
    SessionAccess access,
    SessionResponses responses,
    SessionNotifier notifier,
    ICurrentUser currentUser,
    IClock clock)
{
    public const int MaxRetries = 3;

    public async Task<SessionResponse> EditAsync(
        SessionId id, IAuthorizationPolicy policy, Action<Session, Instant> change, CancellationToken cancellationToken)
    {
        var session = await sessions.LoadLiveAsync(id, cancellationToken);
        var campaign = await access.AuthorizeEditAsync(session, policy, cancellationToken);
        var before = SessionSnapshot.Of(session);

        change(session, clock.GetCurrentInstant());
        await sessions.UpdateAsync(session, cancellationToken);
        await notifier.NotifyAsync(before, session, campaign, cancellationToken);

        return await responses.CreateAsync(session, campaign, cancellationToken);
    }

    public async Task<SessionResponse> PlayAsync(
        SessionId id,
        IAuthorizationPolicy policy,
        Action<Session, UserId, Instant> change,
        CancellationToken cancellationToken)
    {
        for (var attempt = 0; ; attempt++)
        {
            var session = await sessions.LoadLiveAsync(id, cancellationToken);
            var campaign = await access.AuthorizePlayerAsync(session, policy, cancellationToken);
            var before = SessionSnapshot.Of(session);

            change(session, currentUser.Id, clock.GetCurrentInstant());

            try
            {
                await sessions.UpdateAsync(session, cancellationToken);
            }
            catch (ConcurrentChangeException) when (attempt < MaxRetries)
            {
                continue;
            }

            await notifier.NotifyAsync(before, session, campaign, cancellationToken);

            return await responses.CreateAsync(session, campaign, cancellationToken);
        }
    }
}
