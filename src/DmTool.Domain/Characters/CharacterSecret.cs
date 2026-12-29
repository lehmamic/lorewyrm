using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Domain.Characters;

public sealed class CharacterSecret : Entity<CharacterSecretId>
{
    public const int TitleMaxLength = 120;
    public const int TextMaxLength = 20_000;
    public const int MaxPerAuthor = 100;

    public CharacterSecret(
        CharacterSecretId id,
        CharacterId characterId,
        UserId authorId,
        CharacterSecretContent content,
        CharacterSecretRelease? release,
        Instant createdAt,
        Instant? updatedAt,
        Instant? deletedAt,
        long? version = null)
    {
        Id = id;
        CharacterId = characterId;
        AuthorId = authorId;
        Content = content;
        Release = release;
        CreatedAt = createdAt;
        UpdatedAt = updatedAt;
        DeletedAt = deletedAt;
        Version = version;
    }

    public CharacterId CharacterId { get; }

    public UserId AuthorId { get; }

    public CharacterSecretContent Content { get; private set; }

    public CharacterSecretRelease? Release { get; private set; }

    public Instant CreatedAt { get; }

    public Instant? UpdatedAt { get; private set; }

    public Instant? DeletedAt { get; private set; }

    public long? Version { get; private set; }

    public bool IsDeleted => DeletedAt is not null;

    public static CharacterSecret Create(
        CharacterId characterId, UserId authorId, CharacterSecretContent content, Instant now) =>
        new(
            CharacterSecretId.New(),
            characterId,
            authorId,
            Checked(content),
            release: null,
            now,
            updatedAt: null,
            deletedAt: null);

    public bool IsReleasedIn(Character character) =>
        Release is not null && Release == CharacterSecretRelease.In(character);

    public void Change(CharacterSecretContent content, Instant now)
    {
        EnsureNotDeleted();

        Content = Checked(content);
        UpdatedAt = now;
    }

    public void ReleaseIn(Character character, Instant now)
    {
        EnsureNotDeleted();

        Release = CharacterSecretRelease.In(character)
                  ?? throw new DomainException("A secret is released for a campaign, and the character does not play in one.");
        UpdatedAt = now;
    }

    // Also for a deleted secret, so that a restored one is private
    public void EndRelease(Instant now)
    {
        Release = null;
        UpdatedAt = now;
    }

    public CharacterSecret CopyTo(CharacterId characterId)
    {
        EnsureNotDeleted();

        return Create(characterId, AuthorId, Content, CreatedAt);
    }

    public void Delete(Instant now)
    {
        EnsureNotDeleted();

        DeletedAt = now;
        UpdatedAt = now;
    }

    public void Restore(Instant now)
    {
        if (!IsDeleted)
        {
            return;
        }

        DeletedAt = null;
        UpdatedAt = now;
    }

    public void MarkSaved(long version) => Version = version;

    private static CharacterSecretContent Checked(CharacterSecretContent content) =>
        new(
            Text.Required(content.Title, TitleMaxLength, "title of a secret"),
            Text.Optional(content.Text, TextMaxLength, "text of a secret"));

    private void EnsureNotDeleted()
    {
        if (IsDeleted)
        {
            throw new DomainException("The secret has been deleted.");
        }
    }
}
