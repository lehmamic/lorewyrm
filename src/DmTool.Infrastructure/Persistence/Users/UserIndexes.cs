using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Users;

internal sealed class UserIndexes : ICollectionIndexes
{
    public async Task CreateAsync(IMongoDatabase database, CancellationToken cancellationToken)
    {
        var users = database.GetCollection<UserDocument>(UserDocument.CollectionName);

        await users.Indexes.CreateOneAsync(
            new CreateIndexModel<UserDocument>(
                Builders<UserDocument>.IndexKeys.Ascending(user => user.Subject),
                new CreateIndexOptions { Name = "subject_unique", Unique = true }),
            cancellationToken: cancellationToken);
    }
}
