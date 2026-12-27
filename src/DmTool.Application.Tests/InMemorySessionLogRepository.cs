using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Sessions;
using NodaTime;

namespace DmTool.Application.Tests;

internal sealed class InMemorySessionLogRepository : ISessionLogRepository
{
    private readonly List<SessionLog> _logs = [];

    public Task<SessionLog?> FindByIdAsync(SessionLogId id, CancellationToken cancellationToken) =>
        Task.FromResult(_logs.Find(log => log.Id == id));

    public Task<IReadOnlyList<SessionLog>> ListBySessionAsync(SessionId sessionId, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<SessionLog>>([.. _logs.Where(log => !log.IsDeleted && log.SessionId == sessionId)]);

    public Task<IReadOnlyList<SessionLog>> ListSharedCandidatesAsync(
        IReadOnlyCollection<CampaignId> campaignIds,
        IReadOnlyCollection<SessionId> playedSessionIds,
        Instant since,
        CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<SessionLog>>(
        [
            .. _logs.Where(log => !log.IsDeleted
                                  && campaignIds.Contains(log.CampaignId)
                                  && (log.CreatedAt >= since || log.ReleasedAt >= since || playedSessionIds.Contains(log.SessionId))),
        ]);

    public Task AddAsync(SessionLog log, CancellationToken cancellationToken)
    {
        _logs.Add(log);
        return Task.CompletedTask;
    }

    public Task UpdateAsync(SessionLog log, CancellationToken cancellationToken) => Task.CompletedTask;
}
