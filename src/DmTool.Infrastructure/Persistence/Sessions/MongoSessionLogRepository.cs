using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Sessions;
using MongoDB.Driver;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Sessions;

internal sealed class MongoSessionLogRepository(IMongoDatabase database) : ISessionLogRepository
{
    private readonly IMongoCollection<SessionLogDocument> _logs =
        database.GetCollection<SessionLogDocument>(SessionLogDocument.CollectionName);

    public async Task<SessionLog?> FindByIdAsync(SessionLogId id, CancellationToken cancellationToken)
    {
        var document = await _logs.Find(log => log.Id == id).FirstOrDefaultAsync(cancellationToken);
        return document?.ToSessionLog();
    }

    public async Task<IReadOnlyList<SessionLog>> ListBySessionAsync(
        SessionId sessionId, CancellationToken cancellationToken)
    {
        var documents = await _logs
            .Find(log => log.DeletedAt == null && log.SessionId == sessionId)
            .ToListAsync(cancellationToken);

        return [.. documents.Select(document => document.ToSessionLog())];
    }

    public async Task<IReadOnlyList<SessionLog>> ListBySessionsAsync(
        IReadOnlyCollection<SessionId> sessionIds,
        SessionLogKind? kind,
        CharacterId? characterId,
        CancellationToken cancellationToken)
    {
        var filters = Builders<SessionLogDocument>.Filter;
        var filter = filters.Where(log => log.DeletedAt == null && sessionIds.Contains(log.SessionId));

        if (kind is { } wanted)
        {
            filter &= filters.Eq(log => log.Kind, wanted);
        }

        if (characterId is not null)
        {
            filter &= filters.Eq(log => log.CharacterId, characterId);
        }

        var documents = await _logs.Find(filter).ToListAsync(cancellationToken);

        return [.. documents.Select(document => document.ToSessionLog())];
    }

    public async Task<IReadOnlyList<DiaryHead>> ListDiaryHeadsAsync(
        IReadOnlyCollection<SessionId> sessionIds, CancellationToken cancellationToken)
    {
        var diaries = await _logs
            .Find(log => log.DeletedAt == null
                         && sessionIds.Contains(log.SessionId)
                         && log.Kind == SessionLogKind.Diary
                         && log.CharacterId != null)
            .Project(log => new { log.SessionId, log.AuthorId, log.CharacterId, log.IsReleased })
            .ToListAsync(cancellationToken);

        return
        [
            .. diaries.Select(diary =>
                new DiaryHead(diary.SessionId, diary.AuthorId, diary.CharacterId!.Value, diary.IsReleased)),
        ];
    }

    public async Task<IReadOnlyList<SessionLog>> ListSharedCandidatesAsync(
        IReadOnlyCollection<CampaignId> campaignIds,
        IReadOnlyCollection<SessionId> playedSessionIds,
        Instant since,
        CancellationToken cancellationToken)
    {
        var documents = await _logs
            .Find(log => log.DeletedAt == null
                         && campaignIds.Contains(log.CampaignId)
                         && (log.CreatedAt >= since || log.ReleasedAt >= since || playedSessionIds.Contains(log.SessionId)))
            .ToListAsync(cancellationToken);

        return [.. documents.Select(document => document.ToSessionLog())];
    }

    public Task AddAsync(SessionLog log, CancellationToken cancellationToken) =>
        _logs.InsertOneAsync(SessionLogDocument.From(log), cancellationToken: cancellationToken);

    public async Task UpdateAsync(SessionLog log, CancellationToken cancellationToken)
    {
        var loaded = log.Version;
        var next = (loaded ?? 0) + 1;
        var result = await _logs.ReplaceOneAsync(
            document => document.Id == log.Id && document.Version == loaded,
            SessionLogDocument.From(log) with { Version = next },
            cancellationToken: cancellationToken);

        ConcurrentChange.ThrowIfNotMatched(result);
        log.MarkSaved(next);
    }
}
