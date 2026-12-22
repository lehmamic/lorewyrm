using DmTool.Domain.Users;

namespace DmTool.Application.Abstractions.Persistence;

public interface IUserPreferencesRepository
{
    Task<UserPreferences?> FindAsync(UserId userId, CancellationToken cancellationToken);

    Task SaveAsync(UserPreferences preferences, CancellationToken cancellationToken);
}
