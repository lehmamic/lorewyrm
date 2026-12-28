using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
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

    public List<IReadOnlyCollection<SessionId>> LoadedBatches { get; } = [];

    public Task<IReadOnlyList<SessionLog>> ListBySessionsAsync(
        IReadOnlyCollection<SessionId> sessionIds,
        SessionLogKind? kind,
        CharacterId? characterId,
        CancellationToken cancellationToken)
    {
        LoadedBatches.Add(sessionIds);

        return Task.FromResult<IReadOnlyList<SessionLog>>(
        [
            .. _logs.Where(log => !log.IsDeleted
                                  && sessionIds.Contains(log.SessionId)
                                  && (kind is null || log.Kind == kind)
                                  && (characterId is null || log.CharacterId == characterId)),
        ]);
    }

    public Task<IReadOnlyList<DiaryHead>> ListDiaryHeadsAsync(
        IReadOnlyCollection<SessionId> sessionIds, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<DiaryHead>>(
        [
            .. _logs
                .Where(log => !log.IsDeleted
                              && sessionIds.Contains(log.SessionId)
                              && log.Kind == SessionLogKind.Diary
                              && log.CharacterId is not null)
                .Select(log => new DiaryHead(log.SessionId, log.AuthorId, log.CharacterId!.Value, log.IsReleased)),
        ]);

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
