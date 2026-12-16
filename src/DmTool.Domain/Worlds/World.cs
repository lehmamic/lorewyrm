using DmTool.Domain.Appearances;
using DmTool.Domain.Authorization;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Domain.Worlds;

public sealed class World : Entity<WorldId>
{
    public const int NameMaxLength = 120;
    public const int DescriptionMaxLength = 20_000;
    public const int SettingNotesMaxLength = 20_000;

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
        Instant? deletedAt)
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
    }

    public string Name { get; private set; }

    public WorldKind Kind { get; }

    public OfficialSetting? Setting { get; }

    public string? Description { get; private set; }

    public string? SettingNotes { get; private set; }

    public Appearance Appearance { get; private set; }

    public WorldMembers Members { get; }

    public Instant CreatedAt { get; }

    public Instant? UpdatedAt { get; private set; }

    public Instant? DeletedAt { get; private set; }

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
        RuleSystemId ruleSystemId,
        string settingName,
        string? description,
        Appearance appearance,
        Instant now)
    {
        var system = RuleSystemCatalog.RequireActive(ruleSystemId);
        var name = Text.Required(settingName, NameMaxLength, "name of a setting");

        return new(
            WorldId.New(),
            name,
            WorldKind.OfficialSetting,
            new OfficialSetting(system.Id, name),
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

    public bool IsSetting(RuleSystemId ruleSystemId, string settingName) =>
        Setting is { } setting
        && setting.RuleSystemId == ruleSystemId
        && string.Equals(setting.Name, settingName.Trim(), StringComparison.OrdinalIgnoreCase);

    internal void EnsureNotDeleted()
    {
        if (IsDeleted)
        {
            throw new DomainException("The world has been deleted.");
        }
    }
}
