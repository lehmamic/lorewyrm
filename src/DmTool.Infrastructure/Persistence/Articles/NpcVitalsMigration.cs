using DmTool.Domain.Articles;
using DmTool.Infrastructure.Persistence.Sessions;
using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Articles;

// Running fights kept hit points and conditions of NPCs themselves. An article that has vitals is never overwritten.
internal sealed class NpcVitalsMigration : ICollectionMigration
{
    public async Task MigrateAsync(IMongoDatabase database, CancellationToken cancellationToken)
    {
        var sessions = await database.GetCollection<SessionDocument>(SessionDocument.CollectionName)
            .Find(Builders<SessionDocument>.Filter.Where(session =>
                session.DeletedAt == null && session.Run!.Fights.Any(fight => fight.EndedAt == null)))
            .ToListAsync(cancellationToken);
        var filter = Builders<ArticleDocument>.Filter;
        var writes = sessions
            .OrderByDescending(session => session.UpdatedAt ?? session.CreatedAt)
            .SelectMany(session => session.Run!.Fights
                .Where(fight => fight.EndedAt == null)
                .SelectMany(fight => fight.Fighters)
                .Select(document => (session.CampaignId, Fighter: document.ToFighter())))
            .Where(found => found.Fighter.LiveNpcId is not null && found.Fighter.ToVitals() is not null)
            .DistinctBy(found => found.Fighter.LiveNpcId)
            .Select(found => (WriteModel<ArticleDocument>)new UpdateOneModel<ArticleDocument>(
                filter.And(
                    filter.Exists(article => article.Vitals, exists: false),
                    filter.Where(article => article.Id == found.Fighter.LiveNpcId!.Value
                                            && article.CampaignId == found.CampaignId
                                            && article.Category == ArticleCategory.Person)),
                Builders<ArticleDocument>.Update
                    .Set(article => article.Vitals, NpcVitalsDocument.From(found.Fighter.ToVitals()!))
                    .Inc(article => article.Version, 1)))
            .ToList();

        if (writes.Count > 0)
        {
            await database.GetCollection<ArticleDocument>(ArticleDocument.CollectionName)
                .BulkWriteAsync(writes, cancellationToken: cancellationToken);
        }
    }
}
