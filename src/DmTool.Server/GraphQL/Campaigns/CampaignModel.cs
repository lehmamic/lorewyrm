using DmTool.Application.Campaigns;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Server.GraphQL.Appearances;
using DmTool.Server.GraphQL.RuleSystems;
using DmTool.Server.GraphQL.Worlds;
using NodaTime;

namespace DmTool.Server.GraphQL.Campaigns;

[GraphQLName("Campaign")]
public sealed record CampaignModel(
    CampaignId Id,
    WorldSummaryModel World,
    CampaignKind Kind,
    string Name,
    string? Pitch,
    RuleSystemModel RuleSystem,
    int RuleSystemMajor,
    int StartLevel,
    PartyModel Party,
    RhythmModel Rhythm,
    AppearanceModel Appearance,
    CampaignRole? ViewerRole,
    bool ViewerCanEdit,
    bool ViewerCanDelete,
    Instant CreatedAt,
    Instant? UpdatedAt,
    [property: GraphQLDescription("Whether a game master ordered the books. Otherwise the newest one wins.")] bool HasBookOrder,
    [property: GraphQLDescription("Only what a game master has set; every other option has the default of the plugin.")]
    IReadOnlyList<RuleOptionSettingModel> RuleOptions,
    [property: GraphQLDescription("Whether a game master chose the rhythm. A new campaign plays by arrangement until then.")] bool IsRhythmChosen)
{
    public static CampaignModel From(CampaignResponse campaign) =>
        new(
            CampaignId.From(campaign.Id),
            WorldSummaryModel.From(campaign.World),
            campaign.Kind,
            campaign.Name,
            campaign.Pitch,
            RuleSystemModel.From(campaign.RuleSystem),
            campaign.RuleSystemMajor,
            campaign.StartLevel,
            PartyModel.From(campaign.Party),
            RhythmModel.From(campaign.Rhythm),
            AppearanceModel.From(campaign.Appearance),
            campaign.ViewerRole,
            campaign.ViewerCanEdit,
            campaign.ViewerCanDelete,
            campaign.CreatedAt,
            campaign.UpdatedAt,
            campaign.HasBookOrder,
            [.. campaign.RuleOptions.Select(RuleOptionSettingModel.From)],
            campaign.IsRhythmChosen);
}
