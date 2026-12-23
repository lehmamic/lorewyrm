using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Characters;

internal sealed class CharacterStateVersionMigration : ICollectionMigration
{
    public async Task MigrateAsync(IMongoDatabase database, CancellationToken cancellationToken)
    {
        var characters = database.GetCollection<CharacterDocument>(CharacterDocument.CollectionName);
        var former = await characters
            .Find(character => character.StateVersion == null)
            .Project(character => new { character.Id, character.Version, CalculatedWith = character.Calculation!.PluginVersion })
            .ToListAsync(cancellationToken);

        if (former.Count == 0)
        {
            return;
        }

        await characters.BulkWriteAsync(
            former.Select(document => new UpdateOneModel<CharacterDocument>(
                Builders<CharacterDocument>.Filter.Where(
                    character => character.Id == document.Id && character.Version == document.Version),
                Builders<CharacterDocument>.Update
                    .Set(character => character.StateVersion, document.CalculatedWith ?? FormerStateVersion.Value)
                    .Set(character => character.Version, (document.Version ?? 0) + 1))),
            new BulkWriteOptions { IsOrdered = false },
            cancellationToken);
    }
}
