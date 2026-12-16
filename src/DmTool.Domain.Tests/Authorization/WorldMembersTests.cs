using DmTool.Domain.Authorization;
using DmTool.Domain.Users;

namespace DmTool.Domain.Tests.Authorization;

public sealed class WorldMembersTests
{
    private static readonly UserId Owner = UserId.New();
    private static readonly UserId Contributor = UserId.New();
    private static readonly UserId Stranger = UserId.New();

    private static readonly WorldMembers Members = WorldMembers.OwnedBy(Owner).WithContributor(Contributor);

    [Theory]
    [InlineData(WorldPermission.View)]
    [InlineData(WorldPermission.EditContent)]
    [InlineData(WorldPermission.ManageMembers)]
    [InlineData(WorldPermission.Delete)]
    public void OwnersMayDoEverything(WorldPermission permission) => Assert.True(Members.Allows(Owner, permission));

    [Theory]
    [InlineData(WorldPermission.View, true)]
    [InlineData(WorldPermission.EditContent, true)]
    [InlineData(WorldPermission.ManageMembers, false)]
    [InlineData(WorldPermission.Delete, false)]
    public void ContributorsMayViewAndEdit(WorldPermission permission, bool expected) =>
        Assert.Equal(expected, Members.Allows(Contributor, permission));

    [Fact]
    public void NonMembersMayDoNothing()
    {
        Assert.False(Members.Allows(Stranger, WorldPermission.View));
        Assert.Null(Members.RoleOf(Stranger));
    }

    [Fact]
    public void TheOwnerCannotBeAContributor() =>
        Assert.Throws<DomainException>(() => Members.WithContributor(Owner));

    [Fact]
    public void TheOwnerCannotLeave() => Assert.Throws<DomainException>(() => Members.WithoutContributor(Owner));

    [Fact]
    public void TransferringOwnershipKeepsThePreviousOwnerAsContributor()
    {
        var members = Members.TransferOwnership(Contributor);

        Assert.Equal(Contributor, members.Owner);
        Assert.Equal(WorldRole.Contributor, members.RoleOf(Owner));
        Assert.DoesNotContain(Contributor, members.Contributors);
    }

    [Fact]
    public void RestoreDropsTheOwnerFromTheContributors()
    {
        var members = WorldMembers.Restore(Owner, [Owner, Contributor]);

        Assert.Equal(WorldRole.Owner, members.RoleOf(Owner));
        Assert.Equal([Contributor], members.Contributors);
    }
}
