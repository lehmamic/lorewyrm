using NodaTime;

namespace DmTool.Domain.Users;

public sealed class User : Entity<UserId>
{
    public const int SubjectMaxLength = 255;
    public const int DisplayNameMaxLength = 200;
    public const int EmailMaxLength = 320;

    public User(
        UserId id,
        string subject,
        string? displayName,
        string? email,
        Instant createdAt,
        Instant? updatedAt)
    {
        Id = id;
        Subject = subject;
        DisplayName = displayName;
        Email = email;
        CreatedAt = createdAt;
        UpdatedAt = updatedAt;
    }

    public string Subject { get; }

    public string? DisplayName { get; private set; }

    public string? Email { get; private set; }

    public Instant CreatedAt { get; }

    public Instant? UpdatedAt { get; private set; }

    public static User Provision(string subject, string? displayName, string? email, Instant now) =>
        new(
            UserId.New(),
            RequireSubject(subject),
            Truncate(displayName, DisplayNameMaxLength),
            Truncate(email, EmailMaxLength),
            now,
            updatedAt: null);

    public bool SyncFromIdentityProvider(string? displayName, string? email, Instant now)
    {
        var newDisplayName = Truncate(displayName, DisplayNameMaxLength) ?? DisplayName;
        var newEmail = Truncate(email, EmailMaxLength) ?? Email;

        if (newDisplayName == DisplayName && newEmail == Email)
        {
            return false;
        }

        DisplayName = newDisplayName;
        Email = newEmail;
        UpdatedAt = now;

        return true;
    }

    private static string RequireSubject(string subject)
    {
        var trimmed = subject.Trim();

        if (trimmed.Length == 0)
        {
            throw new DomainException("The subject of a user must not be empty.");
        }

        if (trimmed.Length > SubjectMaxLength)
        {
            throw new DomainException($"The subject of a user must not exceed {SubjectMaxLength} characters.");
        }

        return trimmed;
    }

    private static string? Truncate(string? value, int maxLength)
    {
        var trimmed = value?.Trim();

        if (string.IsNullOrEmpty(trimmed))
        {
            return null;
        }

        return trimmed.Length > maxLength ? trimmed[..maxLength].TrimEnd() : trimmed;
    }
}
