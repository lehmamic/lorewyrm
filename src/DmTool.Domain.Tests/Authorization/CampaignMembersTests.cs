using DmTool.Domain.Authorization;
using DmTool.Domain.Users;

namespace DmTool.Domain.Tests.Authorization;

public sealed class CampaignMembersTests
{
    private static readonly UserId GameMaster = UserId.New();
    private static readonly UserId Player = UserId.New();
    private static readonly UserId Stranger = UserId.New();

    private static readonly CampaignMembers Members =
        CampaignMembers.StartedBy(GameMaster).With(Player, CampaignRole.Player);

    [Theory]
    [InlineData(CampaignPermission.View, true)]
    [InlineData(CampaignPermission.ViewSecrets, true)]
    [InlineData(CampaignPermission.EditContent, true)]
    [InlineData(CampaignPermission.ManageMembers, true)]
    [InlineData(CampaignPermission.Delete, true)]
    public void GameMastersMayDoEverything(CampaignPermission permission, bool expected) =>
        Assert.Equal(expected, Members.Allows(GameMaster, permission));

    [Theory]
    [InlineData(CampaignPermission.View, true)]
    [InlineData(CampaignPermission.ViewSecrets, false)]
    [InlineData(CampaignPermission.EditContent, false)]
    [InlineData(CampaignPermission.ManageMembers, false)]
    [InlineData(CampaignPermission.Delete, false)]
    public void PlayersMayOnlyView(CampaignPermission permission, bool expected) =>
        Assert.Equal(expected, Members.Allows(Player, permission));

    [Theory]
    [InlineData(CampaignPermission.View)]
    [InlineData(CampaignPermission.ViewSecrets)]
    public void NonMembersMayDoNothing(CampaignPermission permission)
    {
        Assert.False(Members.Allows(Stranger, permission));
        Assert.Null(Members.RoleOf(Stranger));
        Assert.False(Members.IsMember(Stranger));
    }

    [Fact]
    public void ACampaignMayHaveSeveralGameMasters()
    {
        var members = Members.With(Player, CampaignRole.GameMaster);

        Assert.Equal(new[] { GameMaster, Player }.Order(), members.GameMasters.Order());
        Assert.Empty(members.Players);
    }

    [Fact]
    public void AUserHasOneRolePerCampaign()
    {
        var members = Members.With(Player, CampaignRole.GameMaster).With(Player, CampaignRole.Player);

        Assert.Equal(CampaignRole.Player, members.RoleOf(Player));
        Assert.Equal(2, members.Roles.Count);
    }

    [Fact]
    public void TheLastGameMasterCannotBeRemoved() =>
        Assert.Throws<DomainException>(() => Members.Without(GameMaster));

    [Fact]
    public void TheLastGameMasterCannotBeDemoted() =>
        Assert.Throws<DomainException>(() => Members.With(GameMaster, CampaignRole.Player));

    [Fact]
    public void AGameMasterCanLeaveWhenAnotherOneStays()
    {
        var members = Members.With(Player, CampaignRole.GameMaster).Without(GameMaster);

        Assert.False(members.IsMember(GameMaster));
        Assert.Equal(CampaignRole.GameMaster, members.RoleOf(Player));
    }

    [Fact]
    public void RestoreRejectsACampaignWithoutGameMaster() =>
        Assert.Throws<DomainException>(() =>
            CampaignMembers.Restore([new KeyValuePair<UserId, CampaignRole>(Player, CampaignRole.Player)]));

    [Fact]
    public void ChangesDoNotAlterTheOriginal()
    {
        _ = Members.With(Stranger, CampaignRole.Player);

        Assert.False(Members.IsMember(Stranger));
    }
}
