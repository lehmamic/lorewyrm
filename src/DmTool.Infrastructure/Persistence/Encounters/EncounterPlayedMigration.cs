using DmTool.Domain.Encounters;
using DmTool.Infrastructure.Persistence.Sessions;
using MongoDB.Driver;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Encounters;

internal sealed class EncounterPlayedMigration : ICollectionMigration
{
    public async Task MigrateAsync(IMongoDatabase database, CancellationToken cancellationToken)
    {
        var encounters = database.GetCollection<EncounterDocument>(EncounterDocument.CollectionName);
        var documents = await encounters
            .Find(Builders<EncounterDocument>.Filter.Exists(encounter => encounter.PlayedAt, exists: false))
            .ToListAsync(cancellationToken);

        if (documents.Count == 0)
        {
            return;
        }

        var endedAt = await LastEndedFightsAsync(
            database, [.. documents.Select(document => document.Id)], cancellationToken);

        await encounters.BulkWriteAsync(
            documents.Select(document => Migrated(document, endedAt)),
            new BulkWriteOptions { IsOrdered = false },
            cancellationToken);
    }

    private static async Task<Dictionary<EncounterId, Instant>> LastEndedFightsAsync(
        IMongoDatabase database, HashSet<EncounterId> ids, CancellationToken cancellationToken)
    {
        var sessions = await database.GetCollection<SessionDocument>(SessionDocument.CollectionName)
            .Find(session => session.DeletedAt == null
                && session.Run!.Fights.Any(fight => fight.EndedAt != null && ids.Contains(fight.EncounterId)))
            .ToListAsync(cancellationToken);

        return sessions
            .SelectMany(session => session.Run!.Fights)
            .Where(fight => fight.EndedAt is not null)
            .GroupBy(fight => fight.EncounterId)
            .ToDictionary(fights => fights.Key, fights => fights.Max(fight => fight.EndedAt!.Value));
    }

    private static UpdateOneModel<EncounterDocument> Migrated(
        EncounterDocument document, Dictionary<EncounterId, Instant> endedAt) =>
        new(
            Builders<EncounterDocument>.Filter.Where(
                encounter => encounter.Id == document.Id && encounter.Version == document.Version),
            Builders<EncounterDocument>.Update
                .Set(encounter => encounter.PlayedAt, endedAt.TryGetValue(document.Id, out var ended) ? ended : null)
                .Set(encounter => encounter.Version, (document.Version ?? 0) + 1));
}
