using MongoDB.Bson;
using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Notifications;

internal sealed class NotificationIndexes : ICollectionIndexes
{
    public static readonly TimeSpan Retention = TimeSpan.FromDays(90);

    public async Task CreateAsync(IMongoDatabase database, CancellationToken cancellationToken)
    {
        var notifications = database.GetCollection<NotificationDocument>(NotificationDocument.CollectionName);
        var keys = Builders<NotificationDocument>.IndexKeys;

        await notifications.Indexes.CreateManyAsync(
            [
                new CreateIndexModel<NotificationDocument>(
                    keys.Ascending(notification => notification.RecipientId)
                        .Descending(notification => notification.CreatedAt),
                    new CreateIndexOptions { Name = "recipient_newest" }),
                new CreateIndexModel<NotificationDocument>(
                    keys.Ascending(notification => notification.CreatedAt),
                    new CreateIndexOptions { Name = "created_ttl", ExpireAfter = Retention }),
                new CreateIndexModel<NotificationDocument>(
                    keys.Ascending(notification => notification.SecretId),
                    new CreateIndexOptions<NotificationDocument>
                    {
                        Name = "secret",
                        // Exists would also match the nulls
                        PartialFilterExpression = Builders<NotificationDocument>.Filter.Gt(
                            "secretId", new BsonBinaryData(Guid.Empty, GuidRepresentation.Standard)),
                    }),
            ],
            cancellationToken);
    }
}
