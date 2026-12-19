using DmTool.Domain.Sessions;

namespace DmTool.Application.Abstractions.Persistence;

public interface ISessionLogRepository
{
    Task<SessionLog?> FindByIdAsync(SessionLogId id, CancellationToken cancellationToken);

    Task<IReadOnlyList<SessionLog>> ListBySessionAsync(SessionId sessionId, CancellationToken cancellationToken);

    Task AddAsync(SessionLog log, CancellationToken cancellationToken);

    Task UpdateAsync(SessionLog log, CancellationToken cancellationToken);
}
