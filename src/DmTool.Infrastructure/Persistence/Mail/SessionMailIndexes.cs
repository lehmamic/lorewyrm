using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Mail;

internal sealed class SessionMailIndexes : ICollectionIndexes
{
    public static readonly TimeSpan Retention = TimeSpan.FromDays(7);

    public async Task CreateAsync(IMongoDatabase database, CancellationToken cancellationToken)
    {
        var mails = database.GetCollection<SessionMailDocument>(SessionMailDocument.CollectionName);
        var keys = Builders<SessionMailDocument>.IndexKeys;

        await mails.Indexes.CreateManyAsync(
            [
                new CreateIndexModel<SessionMailDocument>(
                    keys.Ascending(mail => mail.DueAt), new CreateIndexOptions { Name = "due" }),
                new CreateIndexModel<SessionMailDocument>(
                    keys.Ascending(mail => mail.Id.SessionId), new CreateIndexOptions { Name = "session" }),
                new CreateIndexModel<SessionMailDocument>(
                    keys.Ascending(mail => mail.CreatedAt),
                    new CreateIndexOptions { Name = "created_ttl", ExpireAfter = Retention }),
            ],
            cancellationToken);
    }
}
