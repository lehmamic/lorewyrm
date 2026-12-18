using System.Net.Mail;
using DmTool.Domain.Users;

namespace DmTool.Domain.Invitations;

public sealed record Invitee
{
    public const int NameMaxLength = 120;

    private Invitee(UserId? userId, string? email, string? name)
    {
        UserId = userId;
        Email = email;
        Name = name;
    }

    public UserId? UserId { get; }

    public string? Email { get; }

    public string? Name { get; }

    public static Invitee ForUser(UserId user) => new(user, null, null);

    public static Invitee ForEmail(string email) => new(null, RequireEmail(email), null);

    public static Invitee ForName(string name) => new(null, null, Text.Required(name, NameMaxLength, "name of an invitation"));

    public static Invitee Restore(UserId? userId, string? email, string? name) => new(userId, email, name);

    public static string NormalizeEmail(string email) => email.Trim().ToLowerInvariant();

    public bool MayAccept(UserId user) => UserId is null || UserId == user;

    public bool IsAddressedTo(UserId user, string? normalizedEmail) =>
        UserId == user || (normalizedEmail is not null && Email == normalizedEmail);

    public bool IsSamePerson(Invitee other) =>
        (UserId is not null && UserId == other.UserId) || (Email is not null && Email == other.Email);

    private static string RequireEmail(string email)
    {
        var normalized = Text.Required(NormalizeEmail(email), User.EmailMaxLength, "email of an invitation");
        var at = normalized.IndexOf('@', StringComparison.Ordinal);
        var hasOneAt = at > 0 && at == normalized.LastIndexOf('@') && at < normalized.Length - 1;

        return hasOneAt
            && normalized[at - 1] != '.'
            && !normalized.Any(char.IsWhiteSpace)
            && MailAddress.TryCreate(normalized, out var address)
            && address.Address == normalized
            ? normalized
            : throw new DomainException("This is not a valid email address.");
    }
}
