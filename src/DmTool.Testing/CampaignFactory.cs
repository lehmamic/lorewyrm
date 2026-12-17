using DmTool.Domain.Appearances;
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
            RuleSystemCatalog.DnD2024,
            1,
            1,
            Party.Empty,
            Rhythm.ByArrangement,
            Appearance.Default,
            WorldFactory.CreatedAt);
}
