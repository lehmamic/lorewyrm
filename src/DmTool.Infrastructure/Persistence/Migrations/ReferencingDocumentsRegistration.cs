using System.Linq.Expressions;
using System.Runtime.CompilerServices;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.Encounters;
using DmTool.Domain.Migrations;
using DmTool.Domain.Sessions;
using DmTool.Domain.Statblocks;
using DmTool.Domain.Worlds;
using DmTool.Infrastructure.Persistence.Articles;
using DmTool.Infrastructure.Persistence.Campaigns;
using DmTool.Infrastructure.Persistence.Characters;
using DmTool.Infrastructure.Persistence.Encounters;
using DmTool.Infrastructure.Persistence.Sessions;
using DmTool.Infrastructure.Persistence.Statblocks;
using DmTool.Infrastructure.Persistence.Worlds;
using Microsoft.Extensions.DependencyInjection;
using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Migrations;

internal static class ReferencingDocumentsRegistration
{
    public static void AddReferencingDocuments(this IServiceCollection services)
    {
        services.AddReferencingDocuments<CharacterDocument, CharacterId, Character, ICharacterRepository>(
            MigrationSubjectKind.Character,
            CharacterDocument.CollectionName,
            document => document.Id,
            id => id.Value,
            document => document.ToCharacter(),
            (repository, id, cancellationToken) => repository.FindByIdAsync(CharacterId.From(id), cancellationToken),
            (repository, document, cancellationToken) => repository.UpdateAsync(document, cancellationToken));

        services.AddReferencingDocuments<StatblockDocument, StatblockId, Statblock, IStatblockRepository>(
            MigrationSubjectKind.Statblock,
            StatblockDocument.CollectionName,
            document => document.Id,
            id => id.Value,
            document => document.ToStatblock(),
            (repository, id, cancellationToken) => repository.FindByIdAsync(StatblockId.From(id), cancellationToken),
            (repository, document, cancellationToken) => repository.UpdateAsync(document, cancellationToken));

        services.AddReferencingDocuments<ArticleDocument, ArticleId, Article, IArticleRepository>(
            MigrationSubjectKind.Article,
            ArticleDocument.CollectionName,
            document => document.Id,
            id => id.Value,
            document => document.ToArticle(),
            (repository, id, cancellationToken) => repository.FindByIdAsync(ArticleId.From(id), cancellationToken),
            (repository, document, cancellationToken) => repository.UpdateAsync(document, cancellationToken));

        services.AddReferencingDocuments<EncounterDocument, EncounterId, Encounter, IEncounterRepository>(
            MigrationSubjectKind.Encounter,
            EncounterDocument.CollectionName,
            document => document.Id,
            id => id.Value,
            document => document.ToEncounter(),
            (repository, id, cancellationToken) => repository.FindByIdAsync(EncounterId.From(id), cancellationToken),
            (repository, document, cancellationToken) => repository.UpdateAsync(document, cancellationToken));

        services.AddReferencingDocuments<SessionDocument, SessionId, Session, ISessionRepository>(
            MigrationSubjectKind.Session,
            SessionDocument.CollectionName,
            document => document.Id,
            id => id.Value,
            document => document.ToSession(),
            (repository, id, cancellationToken) => repository.FindByIdAsync(SessionId.From(id), cancellationToken),
            (repository, document, cancellationToken) => repository.UpdateAsync(document, cancellationToken));

        services.AddReferencingDocuments<SessionLogDocument, SessionLogId, SessionLog, ISessionLogRepository>(
            MigrationSubjectKind.SessionLog,
            SessionLogDocument.CollectionName,
            document => document.Id,
            id => id.Value,
            document => document.ToSessionLog(),
            (repository, id, cancellationToken) => repository.FindByIdAsync(SessionLogId.From(id), cancellationToken),
            (repository, document, cancellationToken) => repository.UpdateAsync(document, cancellationToken));

        services.AddReferencingDocuments<WorldDocument, WorldId, World, IWorldRepository>(
            MigrationSubjectKind.World,
            WorldDocument.CollectionName,
            document => document.Id,
            id => id.Value,
            document => document.ToWorld([]),
            (repository, id, cancellationToken) => repository.FindByIdAsync(WorldId.From(id), cancellationToken),
            (repository, document, cancellationToken) => repository.UpdateAsync(document, cancellationToken));

        services.AddReferencingDocuments<CampaignDocument, CampaignId, Campaign, ICampaignRepository>(
            MigrationSubjectKind.Campaign,
            CampaignDocument.CollectionName,
            document => document.Id,
            id => id.Value,
            document => document.ToCampaign(),
            (repository, id, cancellationToken) => repository.FindByIdAsync(CampaignId.From(id), cancellationToken),
            (repository, document, cancellationToken) => repository.UpdateAsync(document, cancellationToken));
    }

    private static void AddReferencingDocuments<TDocument, TId, TAggregate, TRepository>(
        this IServiceCollection services,
        MigrationSubjectKind kind,
        string collectionName,
        Expression<Func<TDocument, TId>> idOfDocument,
        Func<TId, Guid> valueOf,
        Func<TDocument, TAggregate> toAggregate,
        Func<TRepository, Guid, CancellationToken, Task<TAggregate?>> find,
        Func<TRepository, TAggregate, CancellationToken, Task> update)
        where TAggregate : class, IReferencesEntries
        where TRepository : notnull =>
        services.AddScoped<IReferencingDocuments>(provider =>
        {
            var repository = provider.GetRequiredService<TRepository>();
            var documents = provider.GetRequiredService<IMongoDatabase>().GetCollection<TDocument>(collectionName);
            var readId = idOfDocument.Compile();

            return new MongoReferencingDocuments<TAggregate>(
                kind,
                async cancellationToken =>
                [
                    .. (await documents.Find(FilterDefinition<TDocument>.Empty)
                            .Project(Builders<TDocument>.Projection.Expression(idOfDocument))
                            .ToListAsync(cancellationToken))
                        .Select(valueOf),
                ],
                cancellationToken => ReadAllAsync(documents, document => new ReferencingDocument(
                    valueOf(readId(document)), toAggregate(document)), cancellationToken),
                (id, cancellationToken) => find(repository, id, cancellationToken),
                (document, cancellationToken) => update(repository, document, cancellationToken));
        });

    private static async IAsyncEnumerable<ReferencingDocument> ReadAllAsync<TDocument>(
        IMongoCollection<TDocument> documents,
        Func<TDocument, ReferencingDocument> read,
        [EnumeratorCancellation] CancellationToken cancellationToken)
    {
        using var cursor = await documents.Find(FilterDefinition<TDocument>.Empty).ToCursorAsync(cancellationToken);
        while (await cursor.MoveNextAsync(cancellationToken))
        {
            foreach (var document in cursor.Current)
            {
                yield return read(document);
            }
        }
    }
}
