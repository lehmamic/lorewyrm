using DmTool.Domain.Articles;
using DmTool.Infrastructure.Persistence.Articles;
using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Characters;

// A server that does not know the group link yet drops it when it saves the character. The article still names the character.
internal sealed class CompanionLinkMigration : ICollectionMigration
{
    public async Task MigrateAsync(IMongoDatabase database, CancellationToken cancellationToken)
    {
        var linked = await database.GetCollection<ArticleDocument>(ArticleDocument.CollectionName)
            .Find(article => article.Category == ArticleCategory.Person && article.Npc!.StatblockCharacterId != null)
            .Project(article => new { article.Id, article.CampaignId, CharacterId = article.Npc!.StatblockCharacterId })
            .ToListAsync(cancellationToken);
        var articleOf = linked.ToLookup(link => (link.CharacterId!.Value, link.CampaignId), link => link.Id);
        var characters = database.GetCollection<CharacterDocument>(CharacterDocument.CollectionName);
        var filter = Builders<CharacterDocument>.Filter;
        var dropped = await characters
            .Find(filter.In(character => character.Id, linked.Select(link => link.CharacterId!.Value))
                  & filter.Eq(character => character.NpcArticleId, null)
                  & filter.Eq(character => character.CompanionArticleId, null))
            .ToListAsync(cancellationToken);
        // One that left the campaign in between is a character of its own.
        dropped = [.. dropped.Where(document => articleOf.Contains((document.Id, document.CampaignId)))];
        if (dropped.Count == 0)
        {
            return;
        }

        await characters.BulkWriteAsync(
            dropped.Select(document => new UpdateOneModel<CharacterDocument>(
                filter.Where(character => character.Id == document.Id && character.Version == document.Version),
                Builders<CharacterDocument>.Update
                    .Set(character => character.CompanionArticleId, articleOf[(document.Id, document.CampaignId)].First())
                    .Set(character => character.Version, (document.Version ?? 0) + 1))),
            new BulkWriteOptions { IsOrdered = false },
            cancellationToken);
    }
}
