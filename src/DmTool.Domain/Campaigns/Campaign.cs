using DmTool.Domain.Appearances;
using DmTool.Domain.Authorization;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using NodaTime;

namespace DmTool.Domain.Campaigns;

public sealed class Campaign : Entity<CampaignId>
{
    public const int NameMaxLength = 120;
    public const int PitchMaxLength = 2_000;
    public const int MinStartLevel = 1;
    public const int MaxStartLevel = 20;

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
        Instant? deletedAt)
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

    public Appearance Appearance { get; private set; }

    public CampaignMembers Members { get; }

    public Instant CreatedAt { get; }

    public Instant? UpdatedAt { get; private set; }

    public Instant? DeletedAt { get; private set; }

    public bool IsDeleted => DeletedAt is not null;

    public static Campaign Start(
        World world,
        UserId gameMaster,
        CampaignKind kind,
        string name,
        string? pitch,
        RuleSystemId ruleSystemId,
        int ruleSystemMajor,
        int startLevel,
        Party party,
        Rhythm rhythm,
        Appearance appearance,
        Instant now)
    {
        world.EnsureNotDeleted();
        EnsureRuleSystemFits(world, ruleSystemId);

        return new Campaign(
            CampaignId.New(),
            world.Id,
            RequireKind(kind),
            Text.Required(name, NameMaxLength, "name of a campaign"),
            Text.Optional(pitch, PitchMaxLength, "pitch of a campaign"),
            ruleSystemId,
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
        RuleSystemId ruleSystemId,
        int ruleSystemMajor,
        int startLevel,
        Instant now)
    {
        EnsureNotDeleted();

        if (world.Id != WorldId)
        {
            throw new DomainException("The campaign does not belong to this world.");
        }

        if (ruleSystemId != RuleSystemId)
        {
            EnsureRuleSystemFits(world, ruleSystemId);
        }

        Kind = RequireKind(kind);
        Name = Text.Required(name, NameMaxLength, "name of a campaign");
        Pitch = Text.Optional(pitch, PitchMaxLength, "pitch of a campaign");
        if (ruleSystemId != RuleSystemId)
        {
            RuleSystemMajor = RequireRuleSystemMajor(ruleSystemMajor);
        }

        RuleSystemId = ruleSystemId;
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
        UpdatedAt = now;
    }

    public void ChangeAppearance(Appearance appearance, Instant now)
    {
        EnsureNotDeleted();

        Appearance = appearance;
        UpdatedAt = now;
    }

    public void Delete(Instant now)
    {
        EnsureNotDeleted();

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

    private static void EnsureRuleSystemFits(World world, RuleSystemId ruleSystemId)
    {
        RuleSystemCatalog.RequireActive(ruleSystemId);

        if (world.Setting is { } setting && setting.RuleSystemId != ruleSystemId)
        {
            throw new DomainException("A campaign in an official setting uses the rule system of that setting.");
        }
    }

    private static CampaignKind RequireKind(CampaignKind kind) =>
        Enum.IsDefined(kind) ? kind : throw new DomainException("The kind of a campaign is not known.");

    private static int RequireRuleSystemMajor(int major) =>
        major < 1 ? throw new DomainException("The major version of a rule system is at least 1.") : major;

    private static int RequireStartLevel(int startLevel) =>
        startLevel is < MinStartLevel or > MaxStartLevel
            ? throw new DomainException($"The start level must be between {MinStartLevel} and {MaxStartLevel}.")
            : startLevel;

    private void EnsureNotDeleted()
    {
        if (IsDeleted)
        {
            throw new DomainException("The campaign has been deleted.");
        }
    }
}
