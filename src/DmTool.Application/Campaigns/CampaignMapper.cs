using DmTool.Application.Appearances;
using DmTool.Application.Authorization;
using DmTool.Application.RuleSystems;
using DmTool.Application.Worlds;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Images;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.Worlds;
using Riok.Mapperly.Abstractions;

namespace DmTool.Application.Campaigns;

[Mapper]
internal static partial class CampaignMapper
{
    public static CampaignResponse ToResponse(
        this Campaign campaign, World world, InstalledRuleSystems systems, IAuthorizationPolicy policy) =>
        campaign.ToResponse(
            systems.Describe(campaign.RuleSystemId).ToResponse(),
            world.ToSummary(policy.Can(world.Members, WorldPermission.View)),
            policy.RoleIn(campaign.Members),
            policy.Can(campaign.Members, CampaignPermission.EditContent),
            policy.Can(campaign.Members, CampaignPermission.Delete),
            campaign.BookOrder.Count > 0);

    [MapperIgnoreSource(nameof(Campaign.Members))]
    [MapperIgnoreSource(nameof(Campaign.Invitations))]
    [MapperIgnoreSource(nameof(Campaign.RemovedMembers))]
    [MapperIgnoreSource(nameof(Campaign.DeletedAt))]
    [MapperIgnoreSource(nameof(Campaign.IsDeleted))]
    [MapperIgnoreSource(nameof(Campaign.Version))]
    [MapperIgnoreSource(nameof(Campaign.BookOrder))]
    [MapperIgnoreSource(nameof(Campaign.WorldId))]
    [MapperIgnoreSource(nameof(Campaign.RuleSystemId))]
    public static partial CampaignResponse ToResponse(
        this Campaign campaign,
        RuleSystemResponse ruleSystem,
        WorldSummaryResponse world,
        CampaignRole? viewerRole,
        bool viewerCanEdit,
        bool viewerCanDelete,
        bool hasBookOrder);

    public static Party ToParty(this PartyData data) => Party.Create(data.Name, data.PlannedPlayers);

    public static Rhythm ToRhythm(this RhythmData data) =>
        Rhythm.Create(data.Kind, data.Slots.Select(slot => new RhythmSlot(slot.Day, slot.Time, slot.Weeks)));

    private static IReadOnlyList<RuleOptionResponse> MapRuleOptions(IReadOnlyDictionary<string, bool> options) =>
        RuleOptionResponse.From(options);

    private static partial PartyResponse MapParty(Party party);

    private static partial RhythmResponse MapRhythm(Rhythm rhythm);

    private static partial RhythmSlotResponse MapSlot(RhythmSlot slot);

    private static AppearanceResponse MapAppearance(DmTool.Domain.Appearances.Appearance appearance) =>
        appearance.ToResponse();

    private static Guid MapCampaignId(CampaignId id) => id.Value;

    private static Guid MapImageId(ImageId id) => id.Value;
}
