using DmTool.Domain.Articles;
using DmTool.Domain.Sessions;
using DmTool.Infrastructure.Persistence.Sessions;
using MongoDB.Bson;
using MongoDB.Driver;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Articles;

internal sealed class ArticlePlayedMigration : ICollectionMigration
{
    // An older server drops the field when it saves an article, so only this record tells that the scenes were marked once.
    private static readonly BsonDocument Done = new("_id", "mark-scenes-of-played-sessions");

    public async Task MigrateAsync(IMongoDatabase database, CancellationToken cancellationToken)
    {
        var finished = database.GetCollection<BsonDocument>("finishedMigrations");

        if (await finished.Find(Done).AnyAsync(cancellationToken))
        {
            return;
        }

        var sessions = database.GetCollection<SessionDocument>(SessionDocument.CollectionName);
        await DatePlayedSessionsAsync(sessions, cancellationToken);
        await MarkScenesAsync(database, sessions, cancellationToken);
        await finished.ReplaceOneAsync(Done, Done, new ReplaceOptions { IsUpsert = true }, cancellationToken);
    }

    // Sessions played before they stored when. One that is saved meanwhile is read again.
    private static async Task DatePlayedSessionsAsync(
        IMongoCollection<SessionDocument> sessions, CancellationToken cancellationToken)
    {
        while (await sessions
                   .Find(session => session.Status == SessionStatus.Played && session.PlayedAt == null)
                   .ToListAsync(cancellationToken) is { Count: > 0 } undated)
        {
            await sessions.BulkWriteAsync(
                undated.Select(document => new UpdateOneModel<SessionDocument>(
                    Builders<SessionDocument>.Filter.Where(
                        session => session.Id == document.Id && session.Version == document.Version),
                    Builders<SessionDocument>.Update
                        .Set(session => session.PlayedAt, PlayedAt(document))
                        .Set(session => session.Version, (document.Version ?? 0) + 1))),
                new BulkWriteOptions { IsOrdered = false },
                cancellationToken);
        }
    }

    private static Instant PlayedAt(SessionDocument document)
    {
        var saved = document.UpdatedAt ?? document.CreatedAt;

        return document.Date?.InUtc().ToInstant() is { } date ? Instant.Min(date, saved) : saved;
    }

    private static async Task MarkScenesAsync(
        IMongoDatabase database, IMongoCollection<SessionDocument> sessions, CancellationToken cancellationToken)
    {
        var filter = Builders<ArticleDocument>.Filter;
        var played = await sessions
            .Find(session => session.DeletedAt == null && session.Status == SessionStatus.Played && session.PlayedAt != null)
            .ToListAsync(cancellationToken);
        var writes = played
            .Select(document => document.ToSession())
            .SelectMany(session => session.SceneIdsOfPath()
                .Select(scene => (Scene: scene, session.CampaignId, session.PlayedAt)))
            .GroupBy(step => (step.Scene, step.CampaignId))
            .Select(steps => (WriteModel<ArticleDocument>)new UpdateOneModel<ArticleDocument>(
                filter.And(
                    filter.Exists(article => article.PlayedAt, exists: false),
                    filter.Where(article => article.Id == steps.Key.Scene
                                            && article.CampaignId == steps.Key.CampaignId
                                            && (article.Category == ArticleCategory.Plot
                                                || article.Category == ArticleCategory.Scene))),
                Builders<ArticleDocument>.Update
                    .Set(article => article.PlayedAt, steps.Max(step => step.PlayedAt))
                    .Inc(article => article.Version, 1)))
            .ToList();

        if (writes.Count > 0)
        {
            await database.GetCollection<ArticleDocument>(ArticleDocument.CollectionName)
                .BulkWriteAsync(writes, cancellationToken: cancellationToken);
        }
    }
}
