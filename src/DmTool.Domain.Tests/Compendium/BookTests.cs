using DmTool.Domain.Authorization;
using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using DmTool.Testing;

namespace DmTool.Domain.Tests.Compendium;

public sealed class BookTests
{
    private static readonly BookId Phb = BookId.From("dnd-2024:phb-2024");

    private readonly UserId _gameMaster = UserId.New();

    [Fact]
    public void ABookIdNamesSystemAndSource()
    {
        Assert.Equal((RuleSystemCatalog.DnD2024, "phb-2024"), (Phb.SystemId, Phb.Source));
        Assert.Equal(Phb, BookId.Of(RuleSystemCatalog.DnD2024, "phb-2024"));
    }

    [Theory]
    [InlineData("")]
    [InlineData("phb-2024")]
    [InlineData("dnd-2024:")]
    [InlineData("dnd-2024:PHB")]
    [InlineData("dnd-2024:spell:fire-bolt")]
    public void RejectsAMalformedBookId(string value) => Assert.False(BookId.TryFrom(value, out _));

    [Fact]
    public void OnlyAGameMasterUnlocksABookOfTheRuleSystem()
    {
        var campaign = CampaignFactory.Start(WorldFactory.Own(_gameMaster), _gameMaster);

        Assert.True(BookUnlock.Create(campaign, Phb, _gameMaster, WorldFactory.CreatedAt).AppliesTo(campaign));
        Assert.Throws<DomainException>(() => BookUnlock.Create(campaign, Phb, UserId.New(), WorldFactory.CreatedAt));
        Assert.Throws<DomainException>(() =>
            BookUnlock.Create(campaign, BookId.From("mausritter:phb-2024"), _gameMaster, WorldFactory.CreatedAt));
    }

    [Fact]
    public void AnUnlockAppliesOnlyWhileItsOwnerIsGameMasterOfThatCampaign()
    {
        var campaign = CampaignFactory.Start(WorldFactory.Own(_gameMaster), _gameMaster);
        var unlock = BookUnlock.Create(campaign, Phb, _gameMaster, WorldFactory.CreatedAt);
        var successor = campaign.Members.With(UserId.New(), CampaignRole.GameMaster);

        Assert.False(unlock.AppliesTo(CampaignFactory.With(campaign, successor.With(_gameMaster, CampaignRole.Player))));
        Assert.False(unlock.AppliesTo(CampaignFactory.With(campaign, successor.Without(_gameMaster))));
        Assert.False(unlock.AppliesTo(CampaignFactory.Start(WorldFactory.Own(_gameMaster), _gameMaster)));
    }
}
