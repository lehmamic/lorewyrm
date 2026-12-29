using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Characters;
using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Application.Tests;

internal sealed class InMemoryCharacterSecretRepository : ICharacterSecretRepository
{
    private readonly List<CharacterSecret> _secrets = [];

    public int Count => _secrets.Count;

    public Dictionary<CharacterId, Instant> DeletedCharacters { get; } = [];

    public Task<CharacterSecret?> FindByIdAsync(CharacterSecretId id, CancellationToken cancellationToken) =>
        Task.FromResult(_secrets.Find(secret => secret.Id == id));

    public Task<IReadOnlyList<CharacterSecret>> FindByIdsAsync(
        IReadOnlyCollection<CharacterSecretId> ids, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<CharacterSecret>>([.. _secrets.Where(secret => ids.Contains(secret.Id))]);

    public Task<IReadOnlyList<CharacterSecret>> ListByCharacterAsync(
        CharacterId characterId, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<CharacterSecret>>(
        [
            .. _secrets.Where(secret => !secret.IsDeleted && secret.CharacterId == characterId)
                .OrderBy(secret => secret.CreatedAt),
        ]);

    public Task<IReadOnlyList<CharacterSecret>> ListReleasedWithDeletedAsync(
        CharacterId characterId, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<CharacterSecret>>(
            [.. _secrets.Where(secret => secret.CharacterId == characterId && secret.Release is not null)]);

    public Task<int> CountAsync(CharacterId characterId, UserId authorId, CancellationToken cancellationToken) =>
        Task.FromResult(_secrets.Count(secret =>
            !secret.IsDeleted && secret.CharacterId == characterId && secret.AuthorId == authorId));

    public Task AddAsync(CharacterSecret secret, CancellationToken cancellationToken)
    {
        _secrets.Add(secret);
        return Task.CompletedTask;
    }

    public Task UpdateAsync(CharacterSecret secret, CancellationToken cancellationToken) => Task.CompletedTask;

    public Task SetCharacterDeletedAtAsync(
        CharacterId characterId, Instant? deletedAt, CancellationToken cancellationToken)
    {
        DeletedCharacters.Remove(characterId);
        if (deletedAt is { } instant)
        {
            DeletedCharacters.Add(characterId, instant);
        }

        return Task.CompletedTask;
    }
}
