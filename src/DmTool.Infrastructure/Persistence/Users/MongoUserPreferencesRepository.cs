using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Users;
using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Users;

internal sealed class MongoUserPreferencesRepository(IMongoDatabase database) : IUserPreferencesRepository
{
    private readonly IMongoCollection<UserPreferencesDocument> _preferences =
        database.GetCollection<UserPreferencesDocument>(UserPreferencesDocument.CollectionName);

    public async Task<UserPreferences?> FindAsync(UserId userId, CancellationToken cancellationToken)
    {
        var document = await _preferences
            .Find(preferences => preferences.Id == userId)
            .FirstOrDefaultAsync(cancellationToken);

        return document?.ToUserPreferences();
    }

    public async Task SaveAsync(UserPreferences preferences, CancellationToken cancellationToken)
    {
        try
        {
            await UpsertAsync(preferences, cancellationToken);
        }
        catch (MongoWriteException exception)
            when (exception.WriteError.Category == ServerErrorCategory.DuplicateKey)
        {
            await UpsertAsync(preferences, cancellationToken);
        }
    }

    private Task UpsertAsync(UserPreferences preferences, CancellationToken cancellationToken) =>
        _preferences.ReplaceOneAsync(
            document => document.Id == preferences.Id,
            UserPreferencesDocument.From(preferences),
            new ReplaceOptions { IsUpsert = true },
            cancellationToken);
}
