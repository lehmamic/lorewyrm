using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Statblocks;
using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Statblocks;

internal sealed class MongoStatblockRepository(IMongoDatabase database) : IStatblockRepository
{
    private readonly IMongoCollection<StatblockDocument> _statblocks =
        database.GetCollection<StatblockDocument>(StatblockDocument.CollectionName);

    public async Task<Statblock?> FindByIdAsync(StatblockId id, CancellationToken cancellationToken)
    {
        var document = await _statblocks.Find(statblock => statblock.Id == id).FirstOrDefaultAsync(cancellationToken);
        return document?.ToStatblock();
    }

    public async Task<IReadOnlyList<Statblock>> FindByIdsAsync(
        IReadOnlyCollection<StatblockId> ids, CancellationToken cancellationToken)
    {
        var documents = await _statblocks.Find(statblock => ids.Contains(statblock.Id)).ToListAsync(cancellationToken);
        return [.. documents.Select(document => document.ToStatblock())];
    }

    public async Task<IReadOnlyList<Statblock>> ListByCampaignAsync(
        CampaignId campaignId, CancellationToken cancellationToken)
    {
        var documents = await _statblocks
            .Find(statblock => statblock.DeletedAt == null && statblock.CampaignId == campaignId)
            .ToListAsync(cancellationToken);

        return [.. documents.Select(document => document.ToStatblock())];
    }

    public Task AddAsync(Statblock statblock, CancellationToken cancellationToken) =>
        _statblocks.InsertOneAsync(StatblockDocument.From(statblock), cancellationToken: cancellationToken);

    public async Task UpdateAsync(Statblock statblock, CancellationToken cancellationToken)
    {
        var loaded = statblock.Version;
        var next = (loaded ?? 0) + 1;
        var result = await _statblocks.ReplaceOneAsync(
            document => document.Id == statblock.Id && document.Version == loaded,
            StatblockDocument.From(statblock) with { Version = next },
            cancellationToken: cancellationToken);

        ConcurrentChange.ThrowIfNotMatched(result);
        statblock.MarkSaved(next);
    }
}
