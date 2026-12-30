using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Sessions;
using DmTool.Domain.Worlds;
using NodaTime;

namespace DmTool.Application.Tests;

internal sealed class InMemorySessionRepository : ISessionRepository
{
    private readonly Dictionary<SessionId, Session> _sessions = [];

    public IReadOnlyCollection<Session> All => _sessions.Values;

    public int ConflictsAhead { get; set; }

    public Action<Session>? CompetingChange { get; set; }

    public Action? AfterUpdate { get; set; }

    public Session Seed(Session session)
    {
        _sessions[session.Id] = Copy(session);
        return session;
    }

    public void Purge(SessionId id) => _sessions.Remove(id);

    public Session Stored(SessionId id) => _sessions[id];

    public Task<Session?> FindByIdAsync(SessionId id, CancellationToken cancellationToken) =>
        Task.FromResult(_sessions.TryGetValue(id, out var session) ? Copy(session) : null);

    public Task<IReadOnlyList<Session>> FindByIdsAsync(
        IReadOnlyCollection<SessionId> ids, CancellationToken cancellationToken) =>
        Find(session => ids.Contains(session.Id));

    public Task<IReadOnlyList<Session>> ListByCampaignsAsync(
        IReadOnlyCollection<CampaignId> campaignIds, CancellationToken cancellationToken) =>
        Find(session => !session.IsDeleted && campaignIds.Contains(session.CampaignId));

    public Task<IReadOnlyList<PlayedSession>> ListPlayedAsync(
        CampaignId campaignId, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<PlayedSession>>(
        [
            .. _sessions.Values
                .Where(session => !session.IsDeleted
                                  && session.CampaignId == campaignId
                                  && session.Status == SessionStatus.Played)
                .Select(session => new PlayedSession(session.Id, session.Title, session.Date, session.CreatedAt)),
        ]);

    public Task<IReadOnlyList<Session>> ListByGuestWorldAsync(WorldId worldId, CancellationToken cancellationToken) =>
        Find(session => !session.IsDeleted && session.Plan.Value.GuestWorldId == worldId);

    public Task<IReadOnlyDictionary<SessionId, Instant?>> FindDeletionsAsync(
        IReadOnlyCollection<SessionId> ids, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyDictionary<SessionId, Instant?>>(_sessions.Values
            .Where(session => ids.Contains(session.Id))
            .ToDictionary(session => session.Id, session => session.DeletedAt));

    public Task AddAsync(Session session, CancellationToken cancellationToken)
    {
        Seed(session);
        return Task.CompletedTask;
    }

    public Task UpdateAsync(Session session, CancellationToken cancellationToken)
    {
        if (CompetingChange is { } compete)
        {
            CompetingChange = null;
            compete(_sessions[session.Id]);
            throw new ConcurrentChangeException();
        }

        if (ConflictsAhead > 0)
        {
            ConflictsAhead--;
            throw new ConcurrentChangeException();
        }

        session.MarkSaved((session.Version ?? 0) + 1);
        Seed(session);
        AfterUpdate?.Invoke();
        return Task.CompletedTask;
    }

    private static Session Copy(Session session) =>
        new(
            session.Id,
            session.CampaignId,
            session.Title,
            session.Status,
            session.Date,
            session.Proposals,
            session.Plan.Value,
            session.CreatedAt,
            session.UpdatedAt,
            session.DeletedAt,
            session.PollCancelledAt,
            session.Version,
            session.Run.Value,
            session.PlayedAt,
            session.LastDate);

    private Task<IReadOnlyList<Session>> Find(Func<Session, bool> predicate) =>
        Task.FromResult<IReadOnlyList<Session>>([.. _sessions.Values.Where(predicate).Select(Copy)]);
}
