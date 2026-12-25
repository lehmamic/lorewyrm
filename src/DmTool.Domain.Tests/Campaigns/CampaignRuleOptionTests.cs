using DmTool.Domain.Campaigns;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using DmTool.Testing;

namespace DmTool.Domain.Tests.Campaigns;

public sealed class CampaignRuleOptionTests
{
    [Fact]
    public void ChangesMergeAndStayAtANewMajor()
    {
        var (campaign, _) = Start();

        campaign.ChangeRuleOptions(new Dictionary<string, bool> { ["rare"] = true, ["lore"] = true }, WorldFactory.CreatedAt);
        campaign.ChangeRuleOptions(new Dictionary<string, bool> { ["lore"] = false }, WorldFactory.CreatedAt);
        campaign.ConfirmRuleSystemUpgrade(2, WorldFactory.CreatedAt);

        Assert.Equal(new Dictionary<string, bool> { ["rare"] = true, ["lore"] = false }, campaign.RuleOptions);
        Assert.Equal(WorldFactory.CreatedAt, campaign.UpdatedAt);
    }

    [Fact]
    public void AnotherRuleSystemEmptiesThemAndADeletedCampaignRefusesThem()
    {
        var (campaign, world) = Start();
        campaign.ChangeRuleOptions(new Dictionary<string, bool> { ["rare"] = true }, WorldFactory.CreatedAt);

        Update(RuleSystemCatalog.Get(campaign.RuleSystemId));
        Assert.Single(campaign.RuleOptions);

        Update(new RuleSystem(RuleSystemId.From("chess"), "Chess", RuleSystemStatus.Active, []));
        Assert.Empty(campaign.RuleOptions);

        campaign.Delete(WorldFactory.CreatedAt);
        Assert.Throws<DomainException>(() =>
            campaign.ChangeRuleOptions(new Dictionary<string, bool> { ["rare"] = true }, WorldFactory.CreatedAt));

        void Update(RuleSystem system) => campaign.UpdateBasics(
            world, campaign.Kind, campaign.Name, null, system, 1, 1, WorldFactory.CreatedAt);
    }

    private static (Campaign Campaign, World World) Start()
    {
        var user = UserId.New();
        var world = WorldFactory.Own(user);
        return (CampaignFactory.Start(world, user), world);
    }
}
