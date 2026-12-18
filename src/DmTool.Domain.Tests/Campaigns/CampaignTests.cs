using DmTool.Domain.Appearances;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using DmTool.Testing;
using NodaTime;

namespace DmTool.Domain.Tests.Campaigns;

public sealed class CampaignTests
{
    private static readonly UserId GameMaster = UserId.New();
    private static readonly Instant Now = WorldFactory.CreatedAt;

    [Fact]
    public void StartsWithTheCreatorAsGameMaster()
    {
        var world = WorldFactory.Own(GameMaster);

        var campaign = CampaignFactory.Start(world, GameMaster);

        Assert.Equal(world.Id, campaign.WorldId);
        Assert.Equal(CampaignRole.GameMaster, campaign.Members.RoleOf(GameMaster));
        Assert.Equal(RuleSystemCatalog.DnD2024, campaign.RuleSystemId);
    }

    [Fact]
    public void RejectsAPlannedRuleSystem() =>
        Assert.Throws<DomainException>(() => Start(ruleSystem: RuleSystemId.From("daggerheart")));

    [Theory]
    [InlineData(0)]
    [InlineData(21)]
    public void RejectsAStartLevelOutOfRange(int level) => Assert.Throws<DomainException>(() => Start(startLevel: level));

    [Fact]
    public void RejectsADeletedWorld()
    {
        var world = WorldFactory.Own(GameMaster);
        world.Delete(0, Now);

        Assert.Throws<DomainException>(() => CampaignFactory.Start(world, GameMaster));
    }

    [Fact]
    public void UpdatesTheBasics()
    {
        var world = WorldFactory.Own(GameMaster);
        var campaign = CampaignFactory.Start(world, GameMaster);

        campaign.UpdateBasics(world, CampaignKind.OneShot, "Night Heist", "Steal the crown", RuleSystemCatalog.DnD2024, 1, 5, Now);

        Assert.Equal(CampaignKind.OneShot, campaign.Kind);
        Assert.Equal("Night Heist", campaign.Name);
        Assert.Equal("Steal the crown", campaign.Pitch);
        Assert.Equal(5, campaign.StartLevel);
    }

    [Fact]
    public void DeletesAndRestores()
    {
        var world = WorldFactory.Own(GameMaster);
        var campaign = CampaignFactory.Start(world, GameMaster);

        campaign.Delete(Now);
        Assert.Throws<DomainException>(() => campaign.ChangeParty(Party.Empty, Now));

        campaign.Restore(world, Now);
        Assert.False(campaign.IsDeleted);
    }

    [Fact]
    public void IsRestoredOnlyInItsOwnLiveWorld()
    {
        var world = WorldFactory.Own(GameMaster);
        var campaign = CampaignFactory.Start(world, GameMaster);
        campaign.Delete(Now);
        world.Delete(0, Now);

        Assert.Throws<DomainException>(() => campaign.Restore(world, Now));
        Assert.Throws<DomainException>(() => campaign.Restore(WorldFactory.Own(GameMaster), Now));
        Assert.True(campaign.IsDeleted);
    }

    [Fact]
    public void KeepsUpToTwelvePlannedPlayers()
    {
        var party = Party.Create(" The Lanterns ", ["Ada", " ", "Ben"]);

        Assert.Equal("The Lanterns", party.Name);
        Assert.Equal(["Ada", "Ben"], party.PlannedPlayers);
        Assert.Throws<DomainException>(() => Party.Create(null, Enumerable.Range(0, 13).Select(index => $"P{index}")));
    }

    [Fact]
    public void RejectsAnUnknownKind() => Assert.Throws<DomainException>(() => Start(kind: (CampaignKind)42));

    [Fact]
    public void RejectsAnUnknownKindOnUpdate()
    {
        var world = WorldFactory.Own(GameMaster);
        var campaign = CampaignFactory.Start(world, GameMaster);

        Assert.Throws<DomainException>(() =>
            campaign.UpdateBasics(world, (CampaignKind)42, "Name", null, RuleSystemCatalog.DnD2024, 1, 1, Now));
    }

    [Fact]
    public void RejectsAnUnknownColour() =>
        Assert.Throws<DomainException>(() => new Appearance((AppearanceColor)42, null));

    [Fact]
    public void StartsPinnedToTheGivenMajor() => Assert.Equal(1, Start().RuleSystemMajor);

    [Fact]
    public void ConfirmsAnUpgradeToAHigherMajor()
    {
        var campaign = Start();

        campaign.ConfirmRuleSystemUpgrade(2, Now);

        Assert.Equal(2, campaign.RuleSystemMajor);
        Assert.Equal(Now, campaign.UpdatedAt);
    }

    [Theory]
    [InlineData(1)]
    [InlineData(0)]
    public void RefusesAnUpgradeThatIsNoHigherMajor(int major) =>
        Assert.Throws<DomainException>(() => Start().ConfirmRuleSystemUpgrade(major, Now));

    [Fact]
    public void RefusesAnUpgradeOfADeletedCampaign()
    {
        var campaign = Start();
        campaign.Delete(Now);

        Assert.Throws<DomainException>(() => campaign.ConfirmRuleSystemUpgrade(2, Now));
    }

    [Fact]
    public void RequiresAMajorOfAtLeastOne()
    {
        var campaign = Start();

        Assert.Throws<DomainException>(() => new Campaign(
            campaign.Id, campaign.WorldId, campaign.Kind, campaign.Name, campaign.Pitch, campaign.RuleSystemId, 0,
            campaign.StartLevel, campaign.Party, campaign.Rhythm, campaign.Appearance, campaign.Members, campaign.CreatedAt,
            null, null));
    }

    private static Campaign Start(RuleSystemId? ruleSystem = null, int startLevel = 1, CampaignKind kind = CampaignKind.Campaign) =>
        Campaign.Start(
            WorldFactory.Own(GameMaster),
            GameMaster,
            kind,
            "The Sunken Crown",
            null,
            ruleSystem ?? RuleSystemCatalog.DnD2024,
            1,
            startLevel,
            Party.Empty,
            Rhythm.ByArrangement,
            Appearance.Default,
            Now);
}
