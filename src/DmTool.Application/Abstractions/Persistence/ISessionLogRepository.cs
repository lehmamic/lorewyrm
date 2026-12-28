using DmTool.Domain.Campaigns;
using DmTool.Domain.Sessions;
using NodaTime;

namespace DmTool.Application.Abstractions.Persistence;

public interface ISessionLogRepository
{
    Task<SessionLog?> FindByIdAsync(SessionLogId id, CancellationToken cancellationToken);

    Task<IReadOnlyList<SessionLog>> ListBySessionAsync(SessionId sessionId, CancellationToken cancellationToken);

    Task<IReadOnlyList<SessionLog>> ListSharedCandidatesAsync(
        IReadOnlyCollection<CampaignId> campaignIds,
        IReadOnlyCollection<SessionId> playedSessionIds,
        Instant since,
        CancellationToken cancellationToken);

    Task AddAsync(SessionLog log, CancellationToken cancellationToken);

    Task UpdateAsync(SessionLog log, CancellationToken cancellationToken);
}
