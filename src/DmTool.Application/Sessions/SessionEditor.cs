using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Articles;
using DmTool.Application.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Sessions;
using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Application.Sessions;

public sealed class SessionEditor(
    ISessionRepository sessions,
    SessionAccess access,
    SessionResponses responses,
    SessionNotifier notifier,
    PlayedScenes playedScenes,
    ICurrentUser currentUser,
    IClock clock)
{
    public const int MaxRetries = 3;

    public Task<SessionResponse> EditAsync(
        SessionId id,
        IAuthorizationPolicy policy,
        SessionPart part,
        Action<Session, Instant> change,
        CancellationToken cancellationToken) =>
        EditAsync(id, policy, part, (_, _) => Task.CompletedTask, change, cancellationToken);

    public Task<SessionResponse> EditAsync(
        SessionId id,
        IAuthorizationPolicy policy,
        SessionPart part,
        Func<Campaign, CancellationToken, Task> verify,
        Action<Session, Instant> change,
        CancellationToken cancellationToken) =>
        EditAsync(
            id, policy, part, (_, campaign, token) => verify(campaign, token), change, _ => Task.CompletedTask, cancellationToken);

    // Settle runs once the session is saved, before the response is read.
    public Task<SessionResponse> EditAsync(
        SessionId id,
        IAuthorizationPolicy policy,
        SessionPart part,
        Func<Session, Campaign, CancellationToken, Task> verify,
        Action<Session, Instant> change,
        Func<CancellationToken, Task> settle,
        CancellationToken cancellationToken) =>
        SaveAsync(
            id,
            async session =>
            {
                var campaign = await access.AuthorizeEditAsync(session, policy, cancellationToken);
                await verify(session, campaign, cancellationToken);

                return campaign;
            },
            part,
            change,
            settle,
            cancellationToken);

    public Task<SessionResponse> PlayAsync(
        SessionId id,
        IAuthorizationPolicy policy,
        Action<Session, UserId, Instant> change,
        CancellationToken cancellationToken) =>
        SaveAsync(
            id,
            session => access.AuthorizePlayerAsync(session, policy, cancellationToken),
            SessionParts.None,
            (session, now) => change(session, currentUser.Id, now),
            _ => Task.CompletedTask,
            cancellationToken);

    private async Task<SessionResponse> SaveAsync(
        SessionId id,
        Func<Session, Task<Campaign>> authorize,
        SessionPart part,
        Action<Session, Instant> change,
        Func<CancellationToken, Task> settle,
        CancellationToken cancellationToken)
    {
        object?[]? expected = null;

        for (var attempt = 0; ; attempt++)
        {
            var session = await sessions.LoadLiveAsync(id, cancellationToken);
            var campaign = await authorize(session);
            object?[] current = [.. part(session)];
            expected ??= current;

            if (!current.SequenceEqual(expected))
            {
                throw new ConcurrentChangeException();
            }

            var before = SessionSnapshot.Of(session);
            var pathBefore = PlayedPath.Of(session);
            change(session, clock.GetCurrentInstant());

            try
            {
                await sessions.UpdateAsync(session, cancellationToken);
            }
            catch (ConcurrentChangeException) when (attempt < MaxRetries)
            {
                continue;
            }

            // The session is saved, so an aborted request must not leave its scenes or NPCs behind.
            await settle(CancellationToken.None);
            await playedScenes.SettleAsync(pathBefore, session, CancellationToken.None);
            await notifier.NotifyAsync(before, session, campaign, cancellationToken);

            return await responses.CreateAsync(session, campaign, cancellationToken);
        }
    }
}
