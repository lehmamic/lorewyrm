using DmTool.Domain.Articles;
using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Articles;

internal sealed class ArticleFieldMigration : ICollectionMigration
{
    public async Task MigrateAsync(IMongoDatabase database, CancellationToken cancellationToken)
    {
        var articles = database.GetCollection<ArticleDocument>(ArticleDocument.CollectionName);
        var documents = await articles
            .Find(article =>
                (article.References.Any(reference => reference.Field == ArticleReferenceFields.FormerAffiliation)
                 && !article.References.Any(reference => reference.Field == ArticleReferenceFields.Faction))
                || (article.References.Any(reference => reference.Field == ArticleReferenceFields.FormerResidence)
                    && !article.References.Any(reference => reference.Field == ArticleReferenceFields.Location))
                || (article.Role == null
                    && article.References.Any(reference => reference.Field == ArticleReferenceFields.FormerRole)))
            .ToListAsync(cancellationToken);

        if (documents.Count == 0)
        {
            return;
        }

        var roles = await PendingRoles.LoadAsync(articles, documents, cancellationToken);
        var writes = documents
            .Select(document => Migrated(document, roles))
            .OfType<WriteModel<ArticleDocument>>()
            .ToList();

        if (writes.Count > 0)
        {
            await articles.BulkWriteAsync(
                writes, new BulkWriteOptions { IsOrdered = false }, cancellationToken);
        }
    }

    private static UpdateOneModel<ArticleDocument>? Migrated(ArticleDocument document, PendingRoles roles)
    {
        var references = ArticleDocument.WithFormerNames(ArticleDocument.WithCurrentNames(document.References));
        var role = document.Role ?? roles.Of(document);

        if (role == document.Role && references.ToHashSet().SetEquals(document.References))
        {
            return null;
        }

        return new UpdateOneModel<ArticleDocument>(
            Builders<ArticleDocument>.Filter.Where(
                article => article.Id == document.Id && article.Version == document.Version),
            Builders<ArticleDocument>.Update
                .Set(article => article.References, references)
                .Set(article => article.Role, role)
                .Inc(article => article.Version, 1));
    }
}
