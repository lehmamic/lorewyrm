using DmTool.Domain.Articles;
using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Articles;

// Texts from before they had a language become the German one, copied by the database so that not a byte changes.
internal sealed class ArticleLanguageMigration : ICollectionMigration
{
    public Task MigrateAsync(IMongoDatabase database, CancellationToken cancellationToken)
    {
        var language = ContentLanguage.Migrated.Value;
        var pipeline = new EmptyPipelineDefinition<ArticleDocument>().Set(article => new ArticleLanguageFields
        {
            Texts = new[]
            {
                new ArticleTextDocument(
                    language,
                    article.Name,
                    article.Aliases,
                    article.Summary,
                    article.Role,
                    (article.References ?? new ArticleReferenceDocument[0])
                        .Where(reference => reference.Field == ArticleReferenceFields.FormerRole)
                        .Select(reference => (ArticleId?)reference.Target)
                        .FirstOrDefault(),
                    article.Content,
                    article.Npc == null
                        ? null
                        : new ArticleNpcTextDocument(
                            article.Npc.Appearance,
                            article.Npc.Background,
                            article.Npc.Motivation,
                            article.Npc.Relationships,
                            article.Npc.Rumours,
                            article.Npc.Secret)),
            },
            Version = (article.Version ?? 0) + 1,
        });

        return database.GetCollection<ArticleDocument>(ArticleDocument.CollectionName).UpdateManyAsync(
            Builders<ArticleDocument>.Filter.Exists(article => article.Texts, exists: false),
            Builders<ArticleDocument>.Update.Pipeline(pipeline),
            cancellationToken: cancellationToken);
    }
}
