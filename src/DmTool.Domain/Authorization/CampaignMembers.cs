using System.Collections.Immutable;
using DmTool.Domain.Users;

namespace DmTool.Domain.Authorization;

public sealed class CampaignMembers
{
    private static readonly ImmutableHashSet<CampaignPermission> GameMasterPermissions =
        [CampaignPermission.View, CampaignPermission.ViewSecrets, CampaignPermission.EditContent, CampaignPermission.ManageMembers, CampaignPermission.Delete];

    private static readonly ImmutableHashSet<CampaignPermission> PlayerPermissions = [CampaignPermission.View];

    private readonly ImmutableDictionary<UserId, CampaignRole> _roles;

    private CampaignMembers(ImmutableDictionary<UserId, CampaignRole> roles)
    {
        if (!roles.Values.Contains(CampaignRole.GameMaster))
        {
            throw new DomainException("A campaign needs at least one game master.");
        }

        _roles = roles;
    }

    public IReadOnlyDictionary<UserId, CampaignRole> Roles => _roles;

    public IEnumerable<UserId> GameMasters => _roles.Where(entry => entry.Value == CampaignRole.GameMaster).Select(entry => entry.Key);

    public IEnumerable<UserId> Players => _roles.Where(entry => entry.Value == CampaignRole.Player).Select(entry => entry.Key);

    public static CampaignMembers StartedBy(UserId gameMaster) =>
        new(ImmutableDictionary<UserId, CampaignRole>.Empty.Add(gameMaster, CampaignRole.GameMaster));

    public static CampaignMembers Restore(IEnumerable<KeyValuePair<UserId, CampaignRole>> roles) =>
        new(roles.ToImmutableDictionary());

    public CampaignRole? RoleOf(UserId user) => _roles.TryGetValue(user, out var role) ? role : null;

    public bool IsMember(UserId user) => _roles.ContainsKey(user);

    public bool Allows(UserId user, CampaignPermission permission) =>
        RoleOf(user) is { } role && PermissionsOf(role).Contains(permission);

    public CampaignMembers With(UserId user, CampaignRole role) => new(_roles.SetItem(user, role));

    public CampaignMembers Without(UserId user) => new(_roles.Remove(user));

    private static ImmutableHashSet<CampaignPermission> PermissionsOf(CampaignRole role) =>
        role switch
        {
            CampaignRole.GameMaster => GameMasterPermissions,
            CampaignRole.Player => PlayerPermissions,
            _ => [],
        };
}
