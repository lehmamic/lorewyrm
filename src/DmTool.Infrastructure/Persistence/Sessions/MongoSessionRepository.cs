using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Sessions;
using DmTool.Domain.Worlds;
using MongoDB.Driver;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Sessions;

internal sealed class MongoSessionRepository(IMongoDatabase database) : ISessionRepository
{
    private readonly IMongoCollection<SessionDocument> _sessions =
        database.GetCollection<SessionDocument>(SessionDocument.CollectionName);

    public async Task<Session?> FindByIdAsync(SessionId id, CancellationToken cancellationToken)
    {
        var document = await _sessions.Find(session => session.Id == id).FirstOrDefaultAsync(cancellationToken);
        return document?.ToSession();
    }

    public async Task<IReadOnlyList<Session>> FindByIdsAsync(
        IReadOnlyCollection<SessionId> ids, CancellationToken cancellationToken)
    {
        var documents = await _sessions.Find(session => ids.Contains(session.Id)).ToListAsync(cancellationToken);
        return [.. documents.Select(document => document.ToSession())];
    }

    public async Task<IReadOnlyList<Session>> ListByCampaignsAsync(
        IReadOnlyCollection<CampaignId> campaignIds, CancellationToken cancellationToken)
    {
        var documents = await _sessions
            .Find(session => session.DeletedAt == null && campaignIds.Contains(session.CampaignId))
            .ToListAsync(cancellationToken);

        return [.. documents.Select(document => document.ToSession())];
    }

    public async Task<IReadOnlyList<PlayedSession>> ListPlayedAsync(
        CampaignId campaignId, CancellationToken cancellationToken) =>
        await _sessions
            .Find(session => session.DeletedAt == null
                             && session.CampaignId == campaignId
                             && session.Status == SessionStatus.Played)
            .Project(session => new PlayedSession(session.Id, session.Title, session.Date, session.CreatedAt))
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<Session>> ListByGuestWorldAsync(WorldId worldId, CancellationToken cancellationToken)
    {
        WorldId? world = worldId;
        var documents = await _sessions
            .Find(session => session.DeletedAt == null && session.GuestWorldId == world)
            .ToListAsync(cancellationToken);

        return [.. documents.Select(document => document.ToSession())];
    }

    public async Task<IReadOnlyDictionary<SessionId, Instant>> ListDeletionsAsync(
        IReadOnlyCollection<SessionId> ids, CancellationToken cancellationToken)
    {
        var deletions = await _sessions
            .Find(session => ids.Contains(session.Id) && session.DeletedAt != null)
            .Project(session => new { session.Id, session.DeletedAt })
            .ToListAsync(cancellationToken);

        return deletions.ToDictionary(deletion => deletion.Id, deletion => deletion.DeletedAt!.Value);
    }

    public Task AddAsync(Session session, CancellationToken cancellationToken) =>
        _sessions.InsertOneAsync(SessionDocument.From(session), cancellationToken: cancellationToken);

    public async Task UpdateAsync(Session session, CancellationToken cancellationToken)
    {
        var loaded = session.Version;
        var next = (loaded ?? 0) + 1;
        var result = await _sessions.ReplaceOneAsync(
            document => document.Id == session.Id && document.Version == loaded,
            SessionDocument.From(session) with { Version = next },
            cancellationToken: cancellationToken);

        ConcurrentChange.ThrowIfNotMatched(result);
        session.MarkSaved(next);
    }
}
