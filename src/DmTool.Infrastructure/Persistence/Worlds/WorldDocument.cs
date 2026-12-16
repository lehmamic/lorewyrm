using DmTool.Domain.Authorization;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using DmTool.Infrastructure.Persistence.Appearances;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Worlds;

internal sealed record WorldDocument(
    WorldId Id,
    string Name,
    WorldKind Kind,
    OfficialSettingDocument? Setting,
    string? Description,
    string? SettingNotes,
    AppearanceDocument Appearance,
    UserId Owner,
    IReadOnlyList<UserId> Contributors,
    Instant CreatedAt,
    Instant? UpdatedAt,
    Instant? DeletedAt)
{
    public const string CollectionName = "worlds";

    public static WorldDocument From(World world) =>
        new(
            world.Id,
            world.Name,
            world.Kind,
            world.Setting is { } setting ? new OfficialSettingDocument(setting.RuleSystemId.Value, setting.Name) : null,
            world.Description,
            world.SettingNotes,
            AppearanceDocument.From(world.Appearance),
            world.Members.Owner,
            [.. world.Members.Contributors],
            world.CreatedAt,
            world.UpdatedAt,
            world.DeletedAt);

    public World ToWorld() =>
        new(
            Id,
            Name,
            Kind,
            Setting is { } setting ? new OfficialSetting(RuleSystemId.From(setting.RuleSystemId), setting.Name) : null,
            Description,
            SettingNotes,
            Appearance.ToAppearance(),
            WorldMembers.Restore(Owner, Contributors),
            CreatedAt,
            UpdatedAt,
            DeletedAt);
}
