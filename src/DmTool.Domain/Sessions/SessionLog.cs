using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Domain.Sessions;

public sealed class SessionLog : Entity<SessionLogId>, IReferencesEntries
{
    public const int TextMaxLength = 50_000;
    public const int SecretMaxLength = 100_000;

    public SessionLog(
        SessionLogId id,
        SessionId sessionId,
        CampaignId campaignId,
        UserId authorId,
        SessionLogKind kind,
        CharacterId? characterId,
        string text,
        string secret,
        bool isReleased,
        bool isSecretReleased,
        Instant createdAt,
        Instant? updatedAt,
        Instant? deletedAt,
        long? version = null,
        Instant? releasedAt = null)
    {
        Id = id;
        SessionId = sessionId;
        CampaignId = campaignId;
        AuthorId = authorId;
        Kind = kind;
        CharacterId = characterId;
        Text = text;
        Secret = new GameMasterSecret<string>(secret);
        IsReleased = isReleased;
        IsSecretReleased = isSecretReleased;
        CreatedAt = createdAt;
        UpdatedAt = updatedAt;
        DeletedAt = deletedAt;
        Version = version;
        ReleasedAt = releasedAt;
    }

    public SessionId SessionId { get; }

    public CampaignId CampaignId { get; }

    public UserId AuthorId { get; }

    public SessionLogKind Kind { get; private set; }

    public CharacterId? CharacterId { get; private set; }

    public string Text { get; private set; }

    public GameMasterSecret<string> Secret { get; private set; }

    public bool IsReleased { get; private set; }

    public bool IsSecretReleased { get; private set; }

    public Instant CreatedAt { get; }

    public Instant? UpdatedAt { get; private set; }

    public Instant? DeletedAt { get; private set; }

    public long? Version { get; private set; }

    public Instant? ReleasedAt { get; private set; }

    public bool IsDeleted => DeletedAt is not null;

    public bool IsByGameMaster => Kind == SessionLogKind.GameMaster;

    public string? ReleasedSecret => IsSecretReleased ? Secret.Value : null;

    public static SessionLog Create(
        Session session,
        UserId authorId,
        SessionLogKind kind,
        string? text,
        string? secret,
        CharacterId? characterId,
        Instant now)
    {
        var log = new SessionLog(
            SessionLogId.New(),
            session.Id,
            session.CampaignId,
            authorId,
            kind,
            characterId: null,
            text: string.Empty,
            secret: string.Empty,
            isReleased: false,
            isSecretReleased: false,
            now,
            updatedAt: null,
            deletedAt: null);
        log.Write(kind, text, secret, characterId);

        return log;
    }

    public void Change(SessionLogKind kind, string? text, string? secret, CharacterId? characterId, Instant now)
    {
        EnsureNotDeleted();

        if (IsByGameMaster != (kind == SessionLogKind.GameMaster))
        {
            throw new DomainException("A log of the game master and an entry of a player cannot be turned into each other.");
        }

        Write(kind, text, secret, characterId);
        UpdatedAt = now;
    }

    public void SetRelease(bool isReleased, Instant now)
    {
        EnsureNotDeleted();

        if (IsByGameMaster)
        {
            throw new DomainException("Players read the log of the game master once the session has been played.");
        }

        ReleasedAt = !isReleased ? null : IsReleased ? ReleasedAt : now;
        IsReleased = isReleased;
        UpdatedAt = now;
    }

    public void SetSecretRelease(bool isReleased, Instant now)
    {
        EnsureNotDeleted();

        if (Secret.Value.Length == 0)
        {
            throw new DomainException("This log has no secret part.");
        }

        IsSecretReleased = isReleased;
        UpdatedAt = now;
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

    public void MapEntryReferences(EntryReferenceMap map)
    {
        Text = map("text", EntryReferenceForm.Markdown, Text, TextMaxLength);
        Secret = new GameMasterSecret<string>(
            map("secret", EntryReferenceForm.Markdown, Secret.Value, SecretMaxLength));
    }

    public void MarkSaved(long version) => Version = version;

    public bool IsVisibleTo(UserId viewer, CampaignRole? role, SessionStatus status)
    {
        return IsVisible(viewer, AuthorId, role, IsDeleted, IsByGameMaster, IsOpenToGroup(status));
    }

    // Without the private rights of an author or game master.
    public bool IsReadByGroup(SessionStatus status) => !IsDeleted && IsOpenToGroup(status);

    public Instant? SharedSince(Session session)
    {
        if (!IsReadByGroup(session.Status))
        {
            return null;
        }

        return IsByGameMaster
            ? Instant.Max(session.PlayedAt ?? CreatedAt, CreatedAt)
            : ReleasedAt ?? CreatedAt;
    }

    internal static bool IsVisible(
        UserId viewer, UserId author, CampaignRole? role, bool isDeleted, bool isByGameMaster, bool isOpenToGroup) =>
        role is not null
        && (viewer == author
            || (!isDeleted && ((isByGameMaster && role == CampaignRole.GameMaster) || isOpenToGroup)));

    // An empty entry would tell players that there is a secret part.
    private bool IsOpenToGroup(SessionStatus status) =>
        IsByGameMaster ? status == SessionStatus.Played && (Text.Length > 0 || IsSecretReleased) : IsReleased;

    private void Write(SessionLogKind kind, string? text, string? secret, CharacterId? characterId)
    {
        if (!Enum.IsDefined(kind))
        {
            throw new DomainException("The kind of the log is not known.");
        }

        var newText = Domain.Text.Optional(text, TextMaxLength, "text of a log") ?? string.Empty;
        var newSecret = Domain.Text.Optional(secret, SecretMaxLength, "secret part of a log") ?? string.Empty;

        if (newText.Length == 0 && newSecret.Length == 0)
        {
            throw new DomainException("A log must not be empty.");
        }

        if (newSecret.Length > 0 && kind != SessionLogKind.GameMaster)
        {
            throw new DomainException("Only the log of the game master has a secret part.");
        }

        if (characterId is not null && kind != SessionLogKind.Diary)
        {
            throw new DomainException("Only a diary belongs to a character.");
        }

        Kind = kind;
        Text = newText;
        Secret = new GameMasterSecret<string>(newSecret);
        IsSecretReleased = IsSecretReleased && newSecret.Length > 0;
        CharacterId = characterId;
    }

    private void EnsureNotDeleted()
    {
        if (IsDeleted)
        {
            throw new DomainException("The log has been deleted.");
        }
    }
}
