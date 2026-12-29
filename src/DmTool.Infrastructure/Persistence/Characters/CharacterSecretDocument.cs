using DmTool.Domain.Characters;
using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Characters;

internal sealed record CharacterSecretDocument(
    CharacterSecretId Id,
    CharacterId CharacterId,
    UserId AuthorId,
    string? Title,
    string? Text,
    CharacterSecretReleaseDocument? Release,
    Instant CreatedAt,
    Instant? UpdatedAt,
    Instant? DeletedAt,
    long? Version = null,
    Instant? CharacterDeletedAt = null)
{
    public const string CollectionName = "characterSecrets";

    public static CharacterSecretDocument From(CharacterSecret secret) =>
        new(
            secret.Id,
            secret.CharacterId,
            secret.AuthorId,
            secret.Content.Title,
            secret.Content.Text,
            secret.Release is { } release ? CharacterSecretReleaseDocument.From(release) : null,
            secret.CreatedAt,
            secret.UpdatedAt,
            secret.DeletedAt,
            secret.Version);

    public CharacterSecret ToSecret() =>
        new(
            Id,
            CharacterId,
            AuthorId,
            new CharacterSecretContent(Title, Text),
            Release?.ToRelease(),
            CreatedAt,
            UpdatedAt,
            DeletedAt,
            Version);
}
