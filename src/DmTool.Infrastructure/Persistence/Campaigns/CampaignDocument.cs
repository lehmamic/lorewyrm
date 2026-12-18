using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Worlds;
using DmTool.Infrastructure.Persistence.Appearances;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Campaigns;

internal sealed record CampaignDocument(
    CampaignId Id,
    WorldId WorldId,
    CampaignKind Kind,
    string Name,
    string? Pitch,
    string RuleSystemId,
    int? RuleSystemMajor,
    int StartLevel,
    PartyDocument Party,
    RhythmDocument Rhythm,
    AppearanceDocument Appearance,
    IReadOnlyList<CampaignMemberDocument> Members,
    Instant CreatedAt,
    Instant? UpdatedAt,
    Instant? DeletedAt,
    IReadOnlyList<CampaignInvitationDocument>? Invitations = null,
    IReadOnlyList<RemovedCampaignMemberDocument>? RemovedMembers = null,
    long? Version = null)
{
    public const string CollectionName = "campaigns";

    public static CampaignDocument From(Campaign campaign) =>
        new(
            campaign.Id,
            campaign.WorldId,
            campaign.Kind,
            campaign.Name,
            campaign.Pitch,
            campaign.RuleSystemId.Value,
            campaign.RuleSystemMajor,
            campaign.StartLevel,
            new PartyDocument(campaign.Party.Name, [.. campaign.Party.PlannedPlayers]),
            new RhythmDocument(
                campaign.Rhythm.Kind,
                [.. campaign.Rhythm.Slots.Select(slot => new RhythmSlotDocument(slot.Day, slot.Time, [.. slot.Weeks]))]),
            AppearanceDocument.From(campaign.Appearance),
            [.. campaign.Members.Roles.Select(entry => new CampaignMemberDocument(entry.Key, entry.Value))],
            campaign.CreatedAt,
            campaign.UpdatedAt,
            campaign.DeletedAt,
            CampaignInvitationDocument.FromBook(campaign.Invitations),
            [.. campaign.RemovedMembers.Select(member => new RemovedCampaignMemberDocument(member.UserId, member.Role, member.RemovedAt))],
            campaign.Version);

    public Campaign ToCampaign() =>
        new(
            Id,
            WorldId,
            Kind,
            Name,
            Pitch,
            Domain.RuleSystems.RuleSystemId.From(RuleSystemId),
            RuleSystemMajor ?? PluginUpdatePolicy.DefaultMajor,
            StartLevel,
            Domain.Campaigns.Party.Create(Party.Name, Party.PlannedPlayers),
            Domain.Campaigns.Rhythm.Create(
                Rhythm.Kind, Rhythm.Slots.Select(slot => new RhythmSlot(slot.Day, slot.Time, slot.Weeks))),
            Appearance.ToAppearance(),
            CampaignMembers.Restore(
                Members.Select(member => KeyValuePair.Create(member.UserId, member.Role))),
            CreatedAt,
            UpdatedAt,
            DeletedAt,
            CampaignInvitationDocument.ToBook(Invitations ?? []),
            RemovedMembers?.Select(member => new RemovedCampaignMember(member.UserId, member.Role, member.RemovedAt)),
            Version);
}
