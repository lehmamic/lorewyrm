using DmTool.Domain.Articles;
using DmTool.Domain.Sessions;
using DmTool.Infrastructure.Persistence.Sessions;
using MongoDB.Driver;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Articles;

internal sealed class ArticlePlayedMigration : ICollectionMigration
{
    public async Task MigrateAsync(IMongoDatabase database, CancellationToken cancellationToken)
    {
        var sessions = database.GetCollection<SessionDocument>(SessionDocument.CollectionName);
        await DatePlayedSessionsAsync(sessions, cancellationToken);
        await MarkScenesAsync(database, sessions, cancellationToken);
    }

    // Sessions played before they stored when.
    private static async Task DatePlayedSessionsAsync(
        IMongoCollection<SessionDocument> sessions, CancellationToken cancellationToken)
    {
        var undated = await sessions
            .Find(session => session.Status == SessionStatus.Played && session.PlayedAt == null)
            .ToListAsync(cancellationToken);

        if (undated.Count == 0)
        {
            return;
        }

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

    private static Instant PlayedAt(SessionDocument document)
    {
        var saved = document.UpdatedAt ?? document.CreatedAt;

        return document.Date?.InUtc().ToInstant() is { } date ? Instant.Min(date, saved) : saved;
    }

    // Only articles without the field are written, so a mark removed by hand never comes back.
    private static async Task MarkScenesAsync(
        IMongoDatabase database, IMongoCollection<SessionDocument> sessions, CancellationToken cancellationToken)
    {
        var articles = database.GetCollection<ArticleDocument>(ArticleDocument.CollectionName);
        var filter = Builders<ArticleDocument>.Filter;
        var unmigrated = filter.Exists(article => article.PlayedAt, exists: false);

        if (!await articles.Find(unmigrated).AnyAsync(cancellationToken))
        {
            return;
        }

        var played = await sessions
            .Find(session => session.DeletedAt == null && session.Status == SessionStatus.Played)
            .ToListAsync(cancellationToken);
        var writes = played
            .SelectMany(session => (session.Run?.ToRun() ?? SessionRun.Empty).SceneIds()
                .Select(scene => (Scene: scene, session.CampaignId, PlayedAt: session.PlayedAt!.Value)))
            .GroupBy(step => (step.Scene, step.CampaignId))
            .Select(steps => (WriteModel<ArticleDocument>)new UpdateOneModel<ArticleDocument>(
                filter.And(
                    unmigrated,
                    filter.Where(article => article.Id == steps.Key.Scene
                                            && article.CampaignId == steps.Key.CampaignId
                                            && (article.Category == ArticleCategory.Plot
                                                || article.Category == ArticleCategory.Scene))),
                Builders<ArticleDocument>.Update
                    .Set(article => article.PlayedAt, steps.Max(step => step.PlayedAt))
                    .Inc(article => article.Version, 1)))
            .ToList();

        writes.Add(new UpdateManyModel<ArticleDocument>(
            unmigrated,
            Builders<ArticleDocument>.Update
                .Set(article => article.PlayedAt, null)
                .Inc(article => article.Version, 1)));

        await articles.BulkWriteAsync(writes, cancellationToken: cancellationToken);
    }
}
