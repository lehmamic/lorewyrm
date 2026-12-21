using System.Collections.Immutable;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Users;

namespace DmTool.Domain.Authorization;

public sealed class WorldMembers
{
    private static readonly ImmutableHashSet<WorldPermission> OwnerPermissions =
        [WorldPermission.View, WorldPermission.EditContent, WorldPermission.ManageMembers, WorldPermission.Delete];

    private static readonly ImmutableHashSet<WorldPermission> ContributorPermissions =
        [WorldPermission.View, WorldPermission.EditContent];

    private static readonly ImmutableHashSet<WorldPermission> ReaderPermissions = [WorldPermission.View];

    private readonly ImmutableDictionary<UserId, WorldRole> _direct;
    private readonly ImmutableDictionary<UserId, ImmutableHashSet<CampaignId>> _campaignsOfMembers;

    private WorldMembers(
        UserId owner,
        ImmutableDictionary<UserId, WorldRole> direct,
        ImmutableDictionary<UserId, ImmutableHashSet<CampaignId>> campaignsOfMembers)
    {
        Owner = owner;
        _direct = direct.Remove(owner);
        _campaignsOfMembers = campaignsOfMembers;
    }

    public UserId Owner { get; }

    public IReadOnlySet<UserId> Contributors => DirectWith(WorldRole.Contributor);

    public IReadOnlySet<UserId> Readers => DirectWith(WorldRole.Reader);

    public IEnumerable<UserId> DirectMembers => _direct.Keys.Prepend(Owner);

    public IEnumerable<UserId> InheritedMembers => _campaignsOfMembers.Keys.Where(user => !IsDirectMember(user));

    public static WorldMembers OwnedBy(UserId owner) => Restore(owner, []);

    public static WorldMembers Restore(
        UserId owner,
        IEnumerable<UserId> contributors,
        IEnumerable<UserId>? readers = null,
        IEnumerable<KeyValuePair<UserId, CampaignId>>? campaignMembers = null) =>
        new(
            owner,
            (readers ?? []).ToImmutableHashSet().ToImmutableDictionary(user => user, _ => WorldRole.Reader)
                .SetItems(contributors.Select(user => KeyValuePair.Create(user, WorldRole.Contributor))),
            (campaignMembers ?? [])
                .GroupBy(member => member.Key, member => member.Value)
                .ToImmutableDictionary(member => member.Key, member => member.ToImmutableHashSet()));

    public WorldRole? RoleOf(UserId user) =>
        user == Owner ? WorldRole.Owner
        : _direct.TryGetValue(user, out var role) ? role
        : _campaignsOfMembers.ContainsKey(user) ? WorldRole.Reader
        : null;

    public bool IsMember(UserId user) => RoleOf(user) is not null;

    public bool IsDirectMember(UserId user) => user == Owner || _direct.ContainsKey(user);

    public IReadOnlySet<CampaignId> CampaignsOf(UserId user) => _campaignsOfMembers.GetValueOrDefault(user, []);

    public bool Allows(UserId user, WorldPermission permission) =>
        RoleOf(user) is { } role && PermissionsOf(role).Contains(permission);

    public WorldMembers With(UserId user, WorldRole role)
    {
        if (user == Owner)
        {
            throw new DomainException("The role of the owner cannot be changed; transfer the ownership first.");
        }

        if (role is not (WorldRole.Contributor or WorldRole.Reader))
        {
            throw new DomainException("A member of a world is either a contributor or a reader.");
        }

        return new(Owner, _direct.SetItem(user, role), _campaignsOfMembers);
    }

    public WorldMembers Without(UserId user) =>
        user == Owner
            ? throw new DomainException("The owner cannot leave a world; transfer the ownership first.")
            : new(Owner, _direct.Remove(user), _campaignsOfMembers);

    public WorldMembers TransferOwnership(UserId newOwner) =>
        newOwner == Owner ? this : new(newOwner, _direct.SetItem(Owner, WorldRole.Contributor), _campaignsOfMembers);

    private ImmutableHashSet<UserId> DirectWith(WorldRole role) =>
        [.. _direct.Where(member => member.Value == role).Select(member => member.Key)];

    private static ImmutableHashSet<WorldPermission> PermissionsOf(WorldRole role) =>
        role switch
        {
            WorldRole.Owner => OwnerPermissions,
            WorldRole.Contributor => ContributorPermissions,
            WorldRole.Reader => ReaderPermissions,
            _ => [],
        };
}
