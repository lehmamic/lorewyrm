using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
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
    Instant? DeletedAt,
    IReadOnlyList<WorldInvitationDocument>? Invitations = null,
    IReadOnlyList<RemovedContributorDocument>? RemovedContributors = null,
    long? Version = null,
    IReadOnlyList<UserId>? Readers = null)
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
            world.DeletedAt,
            WorldInvitationDocument.FromBook(world.Invitations),
            [.. world.RemovedContributors.Select(contributor => new RemovedContributorDocument(contributor.UserId, contributor.RemovedAt, contributor.Role))],
            world.Version,
            [.. world.Members.Readers]);

    public World ToWorld(IEnumerable<KeyValuePair<UserId, CampaignId>> campaignMembers) =>
        new(
            Id,
            Name,
            Kind,
            Setting is { } setting ? new OfficialSetting(RuleSystemId.From(setting.RuleSystemId), setting.Name) : null,
            Description,
            SettingNotes,
            Appearance.ToAppearance(),
            WorldMembers.Restore(Owner, Contributors, Readers, campaignMembers),
            CreatedAt,
            UpdatedAt,
            DeletedAt,
            WorldInvitationDocument.ToBook(Invitations ?? []),
            RemovedContributors?.Select(contributor => new RemovedContributor(
                contributor.UserId, contributor.RemovedAt, contributor.Role ?? WorldRole.Contributor)),
            Version);
}
