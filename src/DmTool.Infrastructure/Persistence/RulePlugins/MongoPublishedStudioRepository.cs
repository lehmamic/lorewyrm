using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.RulePlugins;
using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.RulePlugins;

internal sealed class MongoPublishedStudioRepository(IMongoDatabase database) : IPublishedStudioRepository
{
    private readonly IMongoCollection<PublishedStudioDocument> _studios =
        database.GetCollection<PublishedStudioDocument>(PublishedStudioDocument.CollectionName);

    public async Task<PublishedStudio?> FindAsync(CancellationToken cancellationToken) =>
        (await _studios.Find(studio => studio.Id == PublishedStudioDocument.NewestId).FirstOrDefaultAsync(cancellationToken))
        ?.ToPublishedStudio();

    public Task SaveAsync(PublishedStudio studio, CancellationToken cancellationToken) =>
        _studios.ReplaceOneAsync(
            document => document.Id == PublishedStudioDocument.NewestId,
            PublishedStudioDocument.From(studio),
            new ReplaceOptions { IsUpsert = true },
            cancellationToken);
}
