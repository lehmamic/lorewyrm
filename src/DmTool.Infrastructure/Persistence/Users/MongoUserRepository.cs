using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Users;
using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Users;

internal sealed class MongoUserRepository(IMongoDatabase database) : IUserRepository
{
    private readonly IMongoCollection<UserDocument> _users =
        database.GetCollection<UserDocument>(UserDocument.CollectionName);

    public async Task<User?> FindBySubjectAsync(string subject, CancellationToken cancellationToken)
    {
        var document = await _users.Find(user => user.Subject == subject).FirstOrDefaultAsync(cancellationToken);
        return document?.ToUser();
    }

    public async Task<User?> FindByIdAsync(UserId id, CancellationToken cancellationToken)
    {
        var document = await _users.Find(user => user.Id == id).FirstOrDefaultAsync(cancellationToken);
        return document?.ToUser();
    }

    public async Task<IReadOnlyList<User>> FindByIdsAsync(
        IReadOnlyCollection<UserId> ids, CancellationToken cancellationToken)
    {
        if (ids.Count == 0)
        {
            return [];
        }

        var documents = await _users.Find(user => ids.Contains(user.Id)).ToListAsync(cancellationToken);
        return [.. documents.Select(document => document.ToUser())];
    }

    public async Task AddAsync(User user, CancellationToken cancellationToken)
    {
        try
        {
            await _users.InsertOneAsync(UserDocument.From(user), cancellationToken: cancellationToken);
        }
        catch (MongoWriteException exception)
            when (exception.WriteError.Category == ServerErrorCategory.DuplicateKey)
        {
            throw new DuplicateUserException(user.Subject, exception);
        }
    }

    public Task UpdateAsync(User user, CancellationToken cancellationToken) =>
        _users.ReplaceOneAsync(
            document => document.Id == user.Id,
            UserDocument.From(user),
            cancellationToken: cancellationToken);
}
