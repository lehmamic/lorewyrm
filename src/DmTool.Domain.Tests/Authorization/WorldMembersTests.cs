using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Users;

namespace DmTool.Domain.Tests.Authorization;

public sealed class WorldMembersTests
{
    private static readonly UserId Owner = UserId.New();
    private static readonly UserId Contributor = UserId.New();
    private static readonly UserId Stranger = UserId.New();

    private static readonly WorldMembers Members = WorldMembers.OwnedBy(Owner).With(Contributor, WorldRole.Contributor);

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

    [Theory]
    [InlineData(WorldPermission.View, true)]
    [InlineData(WorldPermission.EditContent, false)]
    [InlineData(WorldPermission.ManageMembers, false)]
    [InlineData(WorldPermission.Delete, false)]
    public void ReadersMayOnlyView(WorldPermission permission, bool expected)
    {
        var (direct, inherited) = (UserId.New(), UserId.New());
        var members = WorldMembers.Restore(Owner, [], [direct], [KeyValuePair.Create(inherited, CampaignId.New())]);

        Assert.Equal(expected, members.Allows(direct, permission));
        Assert.Equal(expected, members.Allows(inherited, permission));
    }

    [Fact]
    public void ADirectRoleWinsOverAnInheritedOneAndNobodyIsListedTwice()
    {
        var (reader, inherited) = (UserId.New(), UserId.New());
        var (first, second) = (CampaignId.New(), CampaignId.New());
        UserId[] everyone = [Owner, Contributor, reader, inherited];
        var members = WorldMembers.Restore(
            Owner,
            [Contributor],
            [reader, Contributor],
            everyone.SelectMany(_ => new[] { first, second }, (user, campaign) => KeyValuePair.Create(user, campaign)));

        Assert.Equal(WorldRole.Owner, members.RoleOf(Owner));
        Assert.Equal(WorldRole.Contributor, members.RoleOf(Contributor));
        Assert.Equal(WorldRole.Reader, members.RoleOf(inherited));
        Assert.Equal([inherited], members.InheritedMembers);
        Assert.Equal(everyone.OrderBy(user => user.Value), members.DirectMembers.Concat(members.InheritedMembers).OrderBy(user => user.Value));
        Assert.Equal(new[] { first, second }.ToHashSet(), members.CampaignsOf(inherited));
        Assert.True(members.IsDirectMember(reader));
        Assert.False(members.IsDirectMember(inherited));
    }

    [Fact]
    public void ALostDirectMembershipFallsBackToTheInheritedOne()
    {
        var members = WorldMembers.Restore(Owner, [Contributor], [], [KeyValuePair.Create(Contributor, CampaignId.New())]);

        Assert.Equal(WorldRole.Reader, members.Without(Contributor).RoleOf(Contributor));
        Assert.Null(Members.Without(Contributor).RoleOf(Contributor));
    }

    [Theory]
    [InlineData(WorldRole.Owner)]
    [InlineData((WorldRole)42)]
    public void OnlyContributorAndReaderCanBeAssigned(WorldRole role) =>
        Assert.Throws<DomainException>(() => Members.With(Contributor, role));

    [Fact]
    public void NonMembersMayDoNothing()
    {
        Assert.False(Members.Allows(Stranger, WorldPermission.View));
        Assert.Null(Members.RoleOf(Stranger));
    }

    [Fact]
    public void TheOwnerCannotBeAContributor() =>
        Assert.Throws<DomainException>(() => Members.With(Owner, WorldRole.Contributor));

    [Fact]
    public void TheOwnerCannotLeave() => Assert.Throws<DomainException>(() => Members.Without(Owner));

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
