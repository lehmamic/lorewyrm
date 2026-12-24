using DmTool.Domain.Appearances;
using DmTool.Domain.Authorization;
using DmTool.Domain.Compendium;
using DmTool.Domain.Invitations;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Domain.Worlds;

public sealed class World : Entity<WorldId>, IReferencesEntries
{
    public const int NameMaxLength = 120;
    public const int DescriptionMaxLength = 20_000;
    public const int SettingNotesMaxLength = 20_000;

    private readonly List<RemovedContributor> _removedContributors;

    public World(
        WorldId id,
        string name,
        WorldKind kind,
        OfficialSetting? setting,
        string? description,
        string? settingNotes,
        Appearance appearance,
        WorldMembers members,
        Instant createdAt,
        Instant? updatedAt,
        Instant? deletedAt,
        InvitationBook<WorldInvitation>? invitations = null,
        IEnumerable<RemovedContributor>? removedContributors = null,
        long? version = null)
    {
        Id = id;
        Name = name;
        Kind = kind;
        Setting = setting;
        Description = description;
        SettingNotes = settingNotes;
        Appearance = appearance;
        Members = members;
        CreatedAt = createdAt;
        UpdatedAt = updatedAt;
        DeletedAt = deletedAt;
        Invitations = invitations ?? InvitationBook<WorldInvitation>.Empty();
        _removedContributors = [.. removedContributors ?? []];
        Version = version;
    }

    public string Name { get; private set; }

    public WorldKind Kind { get; }

    public OfficialSetting? Setting { get; }

    public string? Description { get; private set; }

    public string? SettingNotes { get; private set; }

    public Appearance Appearance { get; private set; }

    public WorldMembers Members { get; private set; }

    public InvitationBook<WorldInvitation> Invitations { get; }

    public IReadOnlyList<RemovedContributor> RemovedContributors => _removedContributors;

    public Instant CreatedAt { get; }

    public Instant? UpdatedAt { get; private set; }

    public Instant? DeletedAt { get; private set; }

    public long? Version { get; private set; }

    public bool IsDeleted => DeletedAt is not null;

    public static World CreateOwn(UserId owner, string name, string? description, Appearance appearance, Instant now) =>
        new(
            WorldId.New(),
            Text.Required(name, NameMaxLength, "name of a world"),
            WorldKind.Own,
            setting: null,
            Text.Optional(description, DescriptionMaxLength, "description of a world"),
            settingNotes: null,
            appearance,
            WorldMembers.OwnedBy(owner),
            now,
            updatedAt: null,
            deletedAt: null);

    public static World CreateOfficialSetting(
        UserId owner,
        RuleSystem ruleSystem,
        string settingName,
        string? description,
        Appearance appearance,
        Instant now)
    {
        ruleSystem.EnsureActive();
        var name = Text.Required(settingName, NameMaxLength, "name of a setting");

        return new(
            WorldId.New(),
            name,
            WorldKind.OfficialSetting,
            new OfficialSetting(ruleSystem.Id, name),
            Text.Optional(description, DescriptionMaxLength, "description of a world"),
            settingNotes: null,
            appearance,
            WorldMembers.OwnedBy(owner),
            now,
            updatedAt: null,
            deletedAt: null);
    }

    public void Update(string name, string? description, string? settingNotes, Instant now)
    {
        EnsureNotDeleted();

        var notes = Text.Optional(settingNotes, SettingNotesMaxLength, "setting notes of a world");

        if (notes is not null && Kind != WorldKind.OfficialSetting)
        {
            throw new DomainException("Only an official setting has setting notes.");
        }

        Name = Text.Required(name, NameMaxLength, "name of a world");
        Description = Text.Optional(description, DescriptionMaxLength, "description of a world");
        SettingNotes = notes;
        UpdatedAt = now;
    }

    public void ChangeAppearance(Appearance appearance, Instant now)
    {
        EnsureNotDeleted();

        Appearance = appearance;
        UpdatedAt = now;
    }

    public WorldInvitation Invite(Invitee invitee, UserId invitedBy, Instant now)
    {
        EnsureNotDeleted();

        if (invitee.UserId is { } user && Members.IsMember(user))
        {
            throw new DomainException("This person is already a member.");
        }

        var invitation = new WorldInvitation(InvitationId.New(), InvitationToken.New(), invitee, invitedBy, now);
        Invitations.Add(invitation, now);
        ChangeMembership(now);

        return invitation;
    }

    public void WithdrawInvitation(InvitationId id, Instant now)
    {
        EnsureNotDeleted();

        Invitations.Withdraw(id, now);
        ChangeMembership(now);
    }

    public void RestoreInvitation(InvitationId id, Instant now)
    {
        EnsureNotDeleted();

        Invitations.PutBack(id, Members.IsDirectMember, now);
        ChangeMembership(now);
    }

    public void AcceptInvitation(InvitationToken token, UserId user, string? verifiedEmail, Instant now)
    {
        EnsureNotDeleted();

        Invitations.Take(token, user, Members.IsDirectMember(user), now);
        Invitations.DropAllFor(user, verifiedEmail);
        Members = Members.With(user, WorldRole.Contributor);
        _removedContributors.RemoveAll(removed => removed.UserId == user);
        ChangeMembership(now);
    }

    public void DeclineInvitation(InvitationToken token, UserId user, Instant now)
    {
        EnsureNotDeleted();

        Invitations.Take(token, user, Members.IsDirectMember(user), now);
        ChangeMembership(now);
    }

    public void ChangeMemberRole(UserId user, WorldRole role, string? email, Instant now)
    {
        EnsureNotDeleted();

        if (!Members.IsMember(user))
        {
            throw new DomainException("This person is not a member of the world.");
        }

        Members = Members.With(user, role);
        Invitations.DropAllFor(user, email);
        _removedContributors.RemoveAll(removed => removed.UserId == user);
        ChangeMembership(now);
    }

    public void RemoveContributor(UserId user, string? email, Instant now)
    {
        EnsureNotDeleted();

        var remaining = Members.Without(user);
        var role = RequireDirectRole(user);
        Members = remaining;
        Invitations.DropAllFor(user, email);
        _removedContributors.RemoveAll(removed => removed.UserId == user);
        _removedContributors.Add(new RemovedContributor(user, now, role));
        ChangeMembership(now);
    }

    public void RestoreContributor(UserId user, Instant now)
    {
        EnsureNotDeleted();

        var removed = _removedContributors.Find(contributor =>
                          contributor.UserId == user && MembershipLimits.CanUndo(contributor.RemovedAt, now))
                      ?? throw new DomainException("This contributor can no longer be restored.");

        Members = Members.With(user, removed.Role);
        _removedContributors.Remove(removed);
        ChangeMembership(now);
    }

    public void TransferOwnership(UserId newOwner, Instant now)
    {
        EnsureNotDeleted();
        RequireDirectRole(newOwner);

        Members = Members.TransferOwnership(newOwner);
        ChangeMembership(now);
    }

    public void Delete(long campaignCount, Instant now)
    {
        EnsureNotDeleted();

        if (campaignCount > 0)
        {
            throw new DomainException("Move or delete its campaigns first.");
        }

        DeletedAt = now;
        UpdatedAt = now;
    }

    public void Restore(Instant now)
    {
        if (!IsDeleted)
        {
            return;
        }

        DeletedAt = null;
        UpdatedAt = now;
    }

    public void MapEntryReferences(EntryReferenceMap map)
    {
        Description = map.Markdown("description", Description, DescriptionMaxLength);
        SettingNotes = map.Markdown("settingNotes", SettingNotes, SettingNotesMaxLength);
    }

    public void MarkSaved(long version) => Version = version;

    public bool IsSetting(RuleSystemId ruleSystemId, string settingName) =>
        Setting is { } setting
        && setting.RuleSystemId == ruleSystemId
        && string.Equals(setting.Name, settingName.Trim(), StringComparison.OrdinalIgnoreCase);

    private WorldRole RequireDirectRole(UserId user) =>
        Members.IsDirectMember(user) && Members.RoleOf(user) is { } role and not WorldRole.Owner
            ? role
            : throw new DomainException("This person is not a direct member of the world.");

    private void ChangeMembership(Instant now)
    {
        _removedContributors.RemoveAll(removed => !MembershipLimits.CanUndo(removed.RemovedAt, now));
        UpdatedAt = now;
    }

    internal void EnsureNotDeleted()
    {
        if (IsDeleted)
        {
            throw new DomainException("The world has been deleted.");
        }
    }
}
