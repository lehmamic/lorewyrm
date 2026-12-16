using DmTool.Domain.Images;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;

namespace DmTool.Application.Abstractions.Persistence;

public interface IWorldRepository
{
    Task<World?> FindByIdAsync(WorldId id, CancellationToken cancellationToken);

    Task<IReadOnlyList<World>> FindByIdsAsync(IReadOnlyCollection<WorldId> ids, CancellationToken cancellationToken);

    Task<IReadOnlyList<World>> ListForMemberAsync(UserId member, CancellationToken cancellationToken);

    Task<World?> FindOfficialSettingAsync(
        UserId owner, RuleSystemId ruleSystemId, string settingName, CancellationToken cancellationToken);

    Task<IReadOnlyList<World>> ListByCoverImageAsync(ImageId imageId, CancellationToken cancellationToken);

    Task AddAsync(World world, CancellationToken cancellationToken);

    Task UpdateAsync(World world, CancellationToken cancellationToken);

    Task RemoveAsync(WorldId id, CancellationToken cancellationToken);
}
