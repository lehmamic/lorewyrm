using DmTool.Domain.Characters;
using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Application.Abstractions.Persistence;

public interface ICharacterSecretRepository
{
    Task<CharacterSecret?> FindByIdAsync(CharacterSecretId id, CancellationToken cancellationToken);

    Task<IReadOnlyList<CharacterSecret>> FindByIdsAsync(
        IReadOnlyCollection<CharacterSecretId> ids, CancellationToken cancellationToken);

    Task<IReadOnlyList<CharacterSecret>> ListByCharacterAsync(CharacterId characterId, CancellationToken cancellationToken);

    Task<IReadOnlyList<CharacterSecret>> ListReleasedWithDeletedAsync(
        CharacterId characterId, CancellationToken cancellationToken);

    Task<int> CountAsync(CharacterId characterId, UserId authorId, CancellationToken cancellationToken);

    Task AddAsync(CharacterSecret secret, CancellationToken cancellationToken);

    Task UpdateAsync(CharacterSecret secret, CancellationToken cancellationToken);

    Task SetCharacterDeletedAtAsync(CharacterId characterId, Instant? deletedAt, CancellationToken cancellationToken);
}
