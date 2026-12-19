using DmTool.Domain.Users;

namespace DmTool.Application.Abstractions.Persistence;

public interface IUserRepository
{
    Task<User?> FindBySubjectAsync(string subject, CancellationToken cancellationToken);

    Task<User?> FindByIdAsync(UserId id, CancellationToken cancellationToken);

    Task<IReadOnlyList<User>> FindByIdsAsync(IReadOnlyCollection<UserId> ids, CancellationToken cancellationToken);
    Task<UserPage> SearchAsync(
        string? text, IReadOnlyCollection<UserId>? among, int skip, int take, CancellationToken cancellationToken);

    Task AddAsync(User user, CancellationToken cancellationToken);

    Task UpdateAsync(User user, CancellationToken cancellationToken);
}
