using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Encounters;
using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Encounters;

internal sealed class MongoEncounterRepository(IMongoDatabase database) : IEncounterRepository
{
    private readonly IMongoCollection<EncounterDocument> _encounters =
        database.GetCollection<EncounterDocument>(EncounterDocument.CollectionName);

    public async Task<Encounter?> FindByIdAsync(EncounterId id, CancellationToken cancellationToken)
    {
        var document = await _encounters.Find(encounter => encounter.Id == id).FirstOrDefaultAsync(cancellationToken);
        return document?.ToEncounter();
    }

    public async Task<IReadOnlyList<Encounter>> FindByIdsAsync(
        IReadOnlyCollection<EncounterId> ids, CancellationToken cancellationToken)
    {
        var documents = await _encounters.Find(encounter => ids.Contains(encounter.Id)).ToListAsync(cancellationToken);
        return [.. documents.Select(document => document.ToEncounter())];
    }

    public async Task<IReadOnlyList<Encounter>> ListByCampaignAsync(
        CampaignId campaignId, CancellationToken cancellationToken)
    {
        var documents = await _encounters
            .Find(encounter => encounter.DeletedAt == null && encounter.CampaignId == campaignId)
            .ToListAsync(cancellationToken);

        return [.. documents.Select(document => document.ToEncounter())];
    }

    public Task AddAsync(Encounter encounter, CancellationToken cancellationToken) =>
        _encounters.InsertOneAsync(EncounterDocument.From(encounter), cancellationToken: cancellationToken);

    public async Task UpdateAsync(Encounter encounter, CancellationToken cancellationToken)
    {
        var loaded = encounter.Version;
        var next = (loaded ?? 0) + 1;
        var result = await _encounters.ReplaceOneAsync(
            document => document.Id == encounter.Id && document.Version == loaded,
            EncounterDocument.From(encounter) with { Version = next },
            cancellationToken: cancellationToken);

        ConcurrentChange.ThrowIfNotMatched(result);
        encounter.MarkSaved(next);
    }
}
