using DmTool.Domain.Users;

namespace DmTool.Application.Abstractions.Identity;

public interface ICurrentUser
{
    bool IsAuthenticated { get; }

    string Subject { get; }

    UserId Id { get; }

    string? Email { get; }

    bool IsEmailVerified { get; }

    string? DisplayName { get; }

    bool IsAdministrator { get; }

    bool IsPackagePublisher { get; }
}
