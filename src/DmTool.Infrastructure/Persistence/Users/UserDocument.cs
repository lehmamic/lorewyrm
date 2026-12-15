using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Users;

internal sealed record UserDocument(
    UserId Id,
    string Subject,
    string? DisplayName,
    string? Email,
    Instant CreatedAt,
    Instant? UpdatedAt)
{
    public const string CollectionName = "users";

    public static UserDocument From(User user) =>
        new(user.Id, user.Subject, user.DisplayName, user.Email, user.CreatedAt, user.UpdatedAt);

    public User ToUser() => new(Id, Subject, DisplayName, Email, CreatedAt, UpdatedAt);
}
