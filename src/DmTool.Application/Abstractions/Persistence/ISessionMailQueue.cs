using DmTool.Application.Sessions;
using DmTool.Domain.Sessions;
using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Application.Abstractions.Persistence;

public interface ISessionMailQueue
{
    Task AddAsync(
        SessionId session,
        IReadOnlyCollection<UserId> recipients,
        SessionSnapshot before,
        Instant dueAt,
        CancellationToken cancellationToken);

    Task PostponeAsync(SessionId session, Instant dueAt, CancellationToken cancellationToken);

    Task RemoveAsync(SessionId session, UserId recipient, CancellationToken cancellationToken);

    Task<PendingSessionMail?> ClaimDueAsync(Duration lease, CancellationToken cancellationToken);

    Task SettleAsync(PendingSessionMail claimed, SessionSnapshot announced, CancellationToken cancellationToken);
}
