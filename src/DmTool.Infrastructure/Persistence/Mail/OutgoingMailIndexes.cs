using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Mail;

internal sealed class OutgoingMailIndexes : ICollectionIndexes
{
    public static readonly TimeSpan Retention = TimeSpan.FromDays(7);

    public async Task CreateAsync(IMongoDatabase database, CancellationToken cancellationToken)
    {
        var mails = database.GetCollection<OutgoingMailDocument>(OutgoingMailDocument.CollectionName);
        var keys = Builders<OutgoingMailDocument>.IndexKeys;

        await mails.Indexes.CreateManyAsync(
            [
                new CreateIndexModel<OutgoingMailDocument>(
                    keys.Ascending(mail => mail.NextAttemptAt),
                    new CreateIndexOptions { Name = "next_attempt" }),
                new CreateIndexModel<OutgoingMailDocument>(
                    keys.Ascending(mail => mail.CreatedAt),
                    new CreateIndexOptions { Name = "created_ttl", ExpireAfter = Retention }),
            ],
            cancellationToken);
    }
}
