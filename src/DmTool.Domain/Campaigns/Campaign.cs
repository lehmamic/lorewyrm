using DmTool.Domain.Appearances;
using DmTool.Domain.Authorization;
using DmTool.Domain.Compendium;
using DmTool.Domain.Invitations;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using NodaTime;

namespace DmTool.Domain.Campaigns;

public sealed class Campaign : Entity<CampaignId>, IReferencesEntries
{
    public const int NameMaxLength = 120;
    public const int PitchMaxLength = 2_000;
    public const int MinStartLevel = 1;
    public const int MaxStartLevel = 20;

    private readonly List<RemovedCampaignMember> _removedMembers;

    public Campaign(
        CampaignId id,
        WorldId worldId,
        CampaignKind kind,
        string name,
        string? pitch,
        RuleSystemId ruleSystemId,
        int ruleSystemMajor,
        int startLevel,
        Party party,
        Rhythm rhythm,
        Appearance appearance,
        CampaignMembers members,
        Instant createdAt,
        Instant? updatedAt,
        Instant? deletedAt,
        InvitationBook<CampaignInvitation>? invitations = null,
        IEnumerable<RemovedCampaignMember>? removedMembers = null,
        long? version = null,
        IEnumerable<BookId>? bookOrder = null,
        IEnumerable<KeyValuePair<string, bool>>? ruleOptions = null,
        bool isRhythmChosen = false)
    {
        Id = id;
        WorldId = worldId;
        Kind = kind;
        Name = name;
        Pitch = pitch;
        RuleSystemId = ruleSystemId;
        RuleSystemMajor = RequireRuleSystemMajor(ruleSystemMajor);
        StartLevel = startLevel;
        Party = party;
        Rhythm = rhythm;
        Appearance = appearance;
        Members = members;
        CreatedAt = createdAt;
        UpdatedAt = updatedAt;
        DeletedAt = deletedAt;
        Invitations = invitations ?? InvitationBook<CampaignInvitation>.Empty();
        _removedMembers = [.. removedMembers ?? []];
        Version = version;
        BookOrder = [.. bookOrder ?? []];
        RuleOptions = new Dictionary<string, bool>(ruleOptions ?? [], StringComparer.Ordinal);
        IsRhythmChosen = isRhythmChosen || rhythm.Kind != RhythmKind.ByArrangement;
    }

    public WorldId WorldId { get; }

    public CampaignKind Kind { get; private set; }

    public string Name { get; private set; }

    public string? Pitch { get; private set; }

    public RuleSystemId RuleSystemId { get; private set; }

    public int RuleSystemMajor { get; private set; }

    public int StartLevel { get; private set; }

    public Party Party { get; private set; }

    public Rhythm Rhythm { get; private set; }

    public bool IsRhythmChosen { get; private set; }

    public Appearance Appearance { get; private set; }

    public CampaignMembers Members { get; private set; }

    public InvitationBook<CampaignInvitation> Invitations { get; }

    public IReadOnlyList<RemovedCampaignMember> RemovedMembers => _removedMembers;

    public IReadOnlyList<BookId> BookOrder { get; private set; }

    public IReadOnlyDictionary<string, bool> RuleOptions { get; private set; }

    public Instant CreatedAt { get; }

    public Instant? UpdatedAt { get; private set; }

    public Instant? DeletedAt { get; private set; }

    public long? Version { get; private set; }

    public bool IsDeleted => DeletedAt is not null;

    public static Campaign Start(
        World world,
        UserId gameMaster,
        CampaignKind kind,
        string name,
        string? pitch,
        RuleSystem ruleSystem,
        int ruleSystemMajor,
        int startLevel,
        Party party,
        Rhythm rhythm,
        Appearance appearance,
        Instant now)
    {
        world.EnsureNotDeleted();
        EnsureRuleSystemFits(world, ruleSystem);

        return new Campaign(
            CampaignId.New(),
            world.Id,
            RequireKind(kind),
            Text.Required(name, NameMaxLength, "name of a campaign"),
            Text.Optional(pitch, PitchMaxLength, "pitch of a campaign"),
            ruleSystem.Id,
            ruleSystemMajor,
            RequireStartLevel(startLevel),
            party,
            rhythm,
            appearance,
            CampaignMembers.StartedBy(gameMaster),
            now,
            updatedAt: null,
            deletedAt: null);
    }

    public void UpdateBasics(
        World world,
        CampaignKind kind,
        string name,
        string? pitch,
        RuleSystem ruleSystem,
        int ruleSystemMajor,
        int startLevel,
        Instant now)
    {
        EnsureNotDeleted();

        EnsureBelongsTo(world);

        if (ruleSystem.Id != RuleSystemId)
        {
            EnsureRuleSystemFits(world, ruleSystem);
        }

        Kind = RequireKind(kind);
        Name = Text.Required(name, NameMaxLength, "name of a campaign");
        Pitch = Text.Optional(pitch, PitchMaxLength, "pitch of a campaign");
        if (ruleSystem.Id != RuleSystemId)
        {
            RuleSystemMajor = RequireRuleSystemMajor(ruleSystemMajor);
            BookOrder = [];
            RuleOptions = new Dictionary<string, bool>(StringComparer.Ordinal);
        }

        RuleSystemId = ruleSystem.Id;
        StartLevel = RequireStartLevel(startLevel);
        UpdatedAt = now;
    }

    public void ConfirmRuleSystemUpgrade(int major, Instant now)
    {
        EnsureNotDeleted();

        if (major <= RuleSystemMajor)
        {
            throw new DomainException($"The campaign already uses major version {RuleSystemMajor} of its rule system.");
        }

        RuleSystemMajor = major;
        UpdatedAt = now;
    }

    public void OrderBooks(IReadOnlyList<BookId> books, Instant now)
    {
        EnsureNotDeleted();

        if (books.Distinct().Count() != books.Count)
        {
            throw new DomainException("A book can only have one place in the order.");
        }

        if (books.Any(book => book.SystemId != RuleSystemId))
        {
            throw new DomainException("Only books of the rule system of the campaign can be ordered.");
        }

        BookOrder = [.. books];
        UpdatedAt = now;
    }

    public void ChangeRuleOptions(IEnumerable<KeyValuePair<string, bool>> changes, Instant now)
    {
        EnsureNotDeleted();

        var options = new Dictionary<string, bool>(RuleOptions, StringComparer.Ordinal);
        foreach (var (option, isEnabled) in changes)
        {
            options[option] = isEnabled;
        }

        RuleOptions = options;
        UpdatedAt = now;
    }

    public void ChangeParty(Party party, Instant now)
    {
        EnsureNotDeleted();

        Party = party;
        UpdatedAt = now;
    }

    public void ChangeRhythm(Rhythm rhythm, Instant now)
    {
        EnsureNotDeleted();

        Rhythm = rhythm;
        IsRhythmChosen = true;
        UpdatedAt = now;
    }

    public void ChangeAppearance(Appearance appearance, Instant now)
    {
        EnsureNotDeleted();

        Appearance = appearance;
        UpdatedAt = now;
    }

    public CampaignInvitation Invite(Invitee invitee, CampaignRole role, UserId invitedBy, Instant now)
    {
        EnsureNotDeleted();

        if (invitee.UserId is { } user && Members.IsMember(user))
        {
            throw new DomainException("This person is already a member.");
        }

        var invitation = new CampaignInvitation(
            InvitationId.New(), InvitationToken.New(), invitee, RequireRole(role), invitedBy, now);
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

        Invitations.PutBack(id, Members.IsMember, now);
        ChangeMembership(now);
    }

    public void AcceptInvitation(InvitationToken token, UserId user, string? verifiedEmail, Instant now)
    {
        EnsureNotDeleted();

        var invitation = Invitations.Take(token, user, Members.IsMember(user), now);
        Invitations.DropAllFor(user, verifiedEmail);
        Members = Members.With(user, invitation.Role);
        _removedMembers.RemoveAll(removed => removed.UserId == user);
        ChangeMembership(now);
    }

    public void DeclineInvitation(InvitationToken token, UserId user, Instant now)
    {
        EnsureNotDeleted();

        Invitations.Take(token, user, Members.IsMember(user), now);
        ChangeMembership(now);
    }

    public void ChangeMemberRole(UserId user, CampaignRole role, Instant now)
    {
        EnsureNotDeleted();
        RequireMember(user);

        Members = Members.With(user, RequireRole(role));
        ChangeMembership(now);
    }

    public void RemoveMember(UserId user, string? email, Instant now)
    {
        EnsureNotDeleted();

        var role = RequireMember(user);
        Members = Members.Without(user);
        Invitations.DropAllFor(user, email);
        _removedMembers.Add(new RemovedCampaignMember(user, role, now));
        ChangeMembership(now);
    }

    public void RestoreMember(UserId user, Instant now)
    {
        EnsureNotDeleted();

        var removed = _removedMembers.Find(member =>
                          member.UserId == user && MembershipLimits.CanUndo(member.RemovedAt, now))
                      ?? throw new DomainException("This member can no longer be restored.");

        Members = Members.With(user, removed.Role);
        _removedMembers.Remove(removed);
        ChangeMembership(now);
    }

    public void Delete(Instant now)
    {
        EnsureNotDeleted();

        DeletedAt = now;
        UpdatedAt = now;
    }

    public void Restore(World world, Instant now)
    {
        EnsureBelongsTo(world);

        if (world.IsDeleted)
        {
            throw new DomainException("Restore the world of this campaign first.");
        }

        if (!IsDeleted)
        {
            return;
        }

        DeletedAt = null;
        UpdatedAt = now;
    }

    public void MapEntryReferences(EntryReferenceMap map) => Pitch = map.Markdown("pitch", Pitch, PitchMaxLength);

    public void MarkSaved(long version) => Version = version;

    private void EnsureBelongsTo(World world)
    {
        if (world.Id != WorldId)
        {
            throw new DomainException("The campaign does not belong to this world.");
        }
    }

    private static void EnsureRuleSystemFits(World world, RuleSystem ruleSystem)
    {
        ruleSystem.EnsureActive();

        if (world.Setting is { } setting && setting.RuleSystemId != ruleSystem.Id)
        {
            throw new DomainException("A campaign in an official setting uses the rule system of that setting.");
        }
    }

    private static CampaignKind RequireKind(CampaignKind kind) =>
        Enum.IsDefined(kind) ? kind : throw new DomainException("The kind of a campaign is not known.");

    private static CampaignRole RequireRole(CampaignRole role) =>
        Enum.IsDefined(role) ? role : throw new DomainException("The role of a member is not known.");

    private static int RequireRuleSystemMajor(int major) =>
        major < 1 ? throw new DomainException("The major version of a rule system is at least 1.") : major;

    private static int RequireStartLevel(int startLevel) =>
        startLevel is < MinStartLevel or > MaxStartLevel
            ? throw new DomainException($"The start level must be between {MinStartLevel} and {MaxStartLevel}.")
            : startLevel;

    private CampaignRole RequireMember(UserId user) =>
        Members.RoleOf(user) ?? throw new DomainException("This person is not a member of the campaign.");

    private void ChangeMembership(Instant now)
    {
        _removedMembers.RemoveAll(removed => !MembershipLimits.CanUndo(removed.RemovedAt, now));
        UpdatedAt = now;
    }

    private void EnsureNotDeleted()
    {
        if (IsDeleted)
        {
            throw new DomainException("The campaign has been deleted.");
        }
    }
}
