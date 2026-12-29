using System.Linq.Expressions;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Characters;
using DmTool.Domain.Users;
using MongoDB.Driver;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Characters;

internal sealed class MongoCharacterSecretRepository(IMongoDatabase database) : ICharacterSecretRepository
{
    private readonly IMongoCollection<CharacterSecretDocument> _secrets =
        database.GetCollection<CharacterSecretDocument>(CharacterSecretDocument.CollectionName);

    public async Task<CharacterSecret?> FindByIdAsync(CharacterSecretId id, CancellationToken cancellationToken)
    {
        var document = await _secrets.Find(secret => secret.Id == id).FirstOrDefaultAsync(cancellationToken);
        return document?.ToSecret();
    }

    public Task<IReadOnlyList<CharacterSecret>> FindByIdsAsync(
        IReadOnlyCollection<CharacterSecretId> ids, CancellationToken cancellationToken) =>
        ListAsync(secret => ids.Contains(secret.Id), cancellationToken);

    public Task<IReadOnlyList<CharacterSecret>> ListByCharacterAsync(
        CharacterId characterId, CancellationToken cancellationToken) =>
        ListAsync(secret => secret.CharacterId == characterId && secret.DeletedAt == null, cancellationToken);

    public Task<IReadOnlyList<CharacterSecret>> ListReleasedWithDeletedAsync(
        CharacterId characterId, CancellationToken cancellationToken) =>
        ListAsync(secret => secret.CharacterId == characterId && secret.Release != null, cancellationToken);

    public async Task<int> CountAsync(CharacterId characterId, UserId authorId, CancellationToken cancellationToken) =>
        (int)await _secrets.CountDocumentsAsync(
            secret => secret.CharacterId == characterId && secret.AuthorId == authorId && secret.DeletedAt == null,
            cancellationToken: cancellationToken);

    public Task AddAsync(CharacterSecret secret, CancellationToken cancellationToken) =>
        _secrets.InsertOneAsync(CharacterSecretDocument.From(secret), cancellationToken: cancellationToken);

    public async Task UpdateAsync(CharacterSecret secret, CancellationToken cancellationToken)
    {
        var loaded = secret.Version;
        var next = (loaded ?? 0) + 1;
        var result = await _secrets.ReplaceOneAsync(
            document => document.Id == secret.Id && document.Version == loaded,
            CharacterSecretDocument.From(secret) with { Version = next },
            cancellationToken: cancellationToken);

        ConcurrentChange.ThrowIfNotMatched(result);
        secret.MarkSaved(next);
    }

    public Task SetCharacterDeletedAtAsync(
        CharacterId characterId, Instant? deletedAt, CancellationToken cancellationToken) =>
        _secrets.UpdateManyAsync(
            secret => secret.CharacterId == characterId,
            Builders<CharacterSecretDocument>.Update.Set(secret => secret.CharacterDeletedAt, deletedAt),
            cancellationToken: cancellationToken);

    private async Task<IReadOnlyList<CharacterSecret>> ListAsync(
        Expression<Func<CharacterSecretDocument, bool>> filter, CancellationToken cancellationToken)
    {
        var documents = await _secrets
            .Find(filter)
            .SortBy(secret => secret.CreatedAt)
            .ThenBy(secret => secret.Id)
            .ToListAsync(cancellationToken);

        return [.. documents.Select(document => document.ToSecret())];
    }
}
