using DmTool.Domain.Appearances;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;

namespace DmTool.Testing;

public static class CampaignFactory
{
    public static Campaign Start(World world, UserId gameMaster, string name = "The Sunken Crown") =>
        Campaign.Start(
            world,
            gameMaster,
            CampaignKind.Campaign,
            name,
            null,
            RuleSystemCatalog.Get(RuleSystemCatalog.DnD2024),
            1,
            1,
            Party.Empty,
            Rhythm.ByArrangement,
            Appearance.Default,
            WorldFactory.CreatedAt);

    public static Campaign With(Campaign campaign, CampaignMembers members, RuleSystemId? ruleSystem = null) =>
        new(
            campaign.Id,
            campaign.WorldId,
            campaign.Kind,
            campaign.Name,
            campaign.Pitch,
            ruleSystem ?? campaign.RuleSystemId,
            campaign.RuleSystemMajor,
            campaign.StartLevel,
            campaign.Party,
            campaign.Rhythm,
            campaign.Appearance,
            members,
            campaign.CreatedAt,
            campaign.UpdatedAt,
            campaign.DeletedAt,
            campaign.Invitations,
            campaign.RemovedMembers,
            campaign.Version,
            campaign.BookOrder,
            campaign.RuleOptions);
}
