using System.Collections.Immutable;
using DmTool.Domain.Users;

namespace DmTool.Domain.Authorization;

public sealed class WorldMembers
{
    private static readonly ImmutableHashSet<WorldPermission> OwnerPermissions =
        [WorldPermission.View, WorldPermission.EditContent, WorldPermission.ManageMembers, WorldPermission.Delete];

    private static readonly ImmutableHashSet<WorldPermission> ContributorPermissions =
        [WorldPermission.View, WorldPermission.EditContent];

    private readonly ImmutableHashSet<UserId> _contributors;

    private WorldMembers(UserId owner, ImmutableHashSet<UserId> contributors)
    {
        Owner = owner;
        _contributors = contributors.Remove(owner);
    }

    public UserId Owner { get; }

    public IReadOnlySet<UserId> Contributors => _contributors;

    public static WorldMembers OwnedBy(UserId owner) => new(owner, []);

    public static WorldMembers Restore(UserId owner, IEnumerable<UserId> contributors) =>
        new(owner, contributors.ToImmutableHashSet());

    public WorldRole? RoleOf(UserId user) =>
        user == Owner ? WorldRole.Owner
        : _contributors.Contains(user) ? WorldRole.Contributor
        : null;

    public bool IsMember(UserId user) => RoleOf(user) is not null;

    public bool Allows(UserId user, WorldPermission permission) =>
        RoleOf(user) is { } role && PermissionsOf(role).Contains(permission);

    public WorldMembers WithContributor(UserId user) =>
        user == Owner
            ? throw new DomainException("The owner of a world cannot also be a contributor.")
            : new(Owner, _contributors.Add(user));

    public WorldMembers WithoutContributor(UserId user) =>
        user == Owner
            ? throw new DomainException("The owner cannot leave a world; transfer the ownership first.")
            : new(Owner, _contributors.Remove(user));

    public WorldMembers TransferOwnership(UserId newOwner) =>
        newOwner == Owner ? this : new(newOwner, _contributors.Add(Owner));

    private static ImmutableHashSet<WorldPermission> PermissionsOf(WorldRole role) =>
        role switch
        {
            WorldRole.Owner => OwnerPermissions,
            WorldRole.Contributor => ContributorPermissions,
            _ => [],
        };
}
