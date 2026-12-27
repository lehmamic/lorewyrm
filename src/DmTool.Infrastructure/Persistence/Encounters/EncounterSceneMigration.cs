using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Encounters;

internal sealed class EncounterSceneMigration : ICollectionMigration
{
    public async Task MigrateAsync(IMongoDatabase database, CancellationToken cancellationToken)
    {
        var encounters = database.GetCollection<EncounterDocument>(EncounterDocument.CollectionName);
        var documents = await encounters
            .Find(Builders<EncounterDocument>.Filter.Exists(encounter => encounter.SceneIds, exists: false))
            .ToListAsync(cancellationToken);

        if (documents.Count == 0)
        {
            return;
        }

        await encounters.BulkWriteAsync(
            documents.Select(Migrated), new BulkWriteOptions { IsOrdered = false }, cancellationToken);
    }

    private static UpdateOneModel<EncounterDocument> Migrated(EncounterDocument document) =>
        new(
            Builders<EncounterDocument>.Filter.Where(
                encounter => encounter.Id == document.Id && encounter.Version == document.Version),
            Builders<EncounterDocument>.Update
                .Set(encounter => encounter.SceneIds, document.CurrentSceneIds)
                .Set(encounter => encounter.Version, (document.Version ?? 0) + 1));
}
