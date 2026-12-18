using DmTool.Domain.Authorization;
using DmTool.Domain.Invitations;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using DmTool.Testing;
using NodaTime;

namespace DmTool.Domain.Tests.Worlds;

public sealed class WorldMembershipTests
{
    private static readonly UserId Owner = UserId.New();
    private static readonly UserId Ada = UserId.New();
    private static readonly Instant Now = WorldFactory.CreatedAt;
    private static readonly Instant TooLate = Now + MembershipLimits.UndoWindow + Duration.FromSeconds(1);

    private readonly World _world = WorldFactory.Own(Owner);

    [Fact]
    public void AcceptingMakesAContributor()
    {
        var invitation = Invite(Invitee.ForEmail("ada@example.com"));

        _world.AcceptInvitation(invitation.Token, Ada, null, Now);

        Assert.Equal(WorldRole.Contributor, _world.Members.RoleOf(Ada));
        Assert.Empty(_world.Invitations.Open);
    }

    [Fact]
    public void TheOwnerCannotUseAnInvitationUp()
    {
        var invitation = Invite(Invitee.ForName("Ada"));

        Assert.Throws<DomainException>(() => _world.AcceptInvitation(invitation.Token, Owner, null, Now));
        Assert.Throws<DomainException>(() => Invite(Invitee.ForUser(Owner)));
        Assert.Single(_world.Invitations.Open);
    }

    [Fact]
    public void DeclinesAndWithdrawsAndRestoresInvitations()
    {
        var declined = Invite(Invitee.ForName("Ada"));
        _world.DeclineInvitation(declined.Token, Ada, Now);
        Assert.Empty(_world.Invitations.Open);

        var withdrawn = Invite(Invitee.ForName("Ben"));
        _world.WithdrawInvitation(withdrawn.Id, Now);
        Assert.Empty(_world.Invitations.Open);

        _world.RestoreInvitation(withdrawn.Id, Now);
        Assert.Single(_world.Invitations.Open);
    }

    [Fact]
    public void DoesNotRestoreAnInvitationOfSomeoneWhoJoinedMeanwhile()
    {
        var first = Invite(Invitee.ForUser(Ada));
        _world.WithdrawInvitation(first.Id, Now);
        Join(Ada);

        Assert.Throws<DomainException>(() => _world.RestoreInvitation(first.Id, Now));
    }

    [Fact]
    public void RemovesAndRestoresAContributor()
    {
        Join(Ada);

        _world.RemoveContributor(Ada, null, Now);
        Assert.False(_world.Members.IsMember(Ada));

        _world.RestoreContributor(Ada, Now);
        Assert.Equal(WorldRole.Contributor, _world.Members.RoleOf(Ada));

        _world.RemoveContributor(Ada, null, Now);
        Assert.Throws<DomainException>(() => _world.RestoreContributor(Ada, TooLate));
        Assert.Throws<DomainException>(() => _world.RestoreContributor(UserId.New(), Now));
    }

    [Fact]
    public void NeitherTheOwnerNorAStrangerCanBeRemoved()
    {
        Assert.Throws<DomainException>(() => _world.RemoveContributor(Owner, null, Now));
        Assert.Throws<DomainException>(() => _world.RemoveContributor(UserId.New(), null, Now));
    }

    [Fact]
    public void TransfersTheOwnershipToAContributorOnly()
    {
        Join(Ada);

        Assert.Throws<DomainException>(() => _world.TransferOwnership(UserId.New(), Now));
        Assert.Throws<DomainException>(() => _world.TransferOwnership(Owner, Now));
        _world.TransferOwnership(Ada, Now);

        Assert.Equal(Ada, _world.Members.Owner);
        Assert.Equal([Owner], _world.Members.Contributors);
    }

    [Fact]
    public void ADeletedWorldTakesNoMembershipChanges()
    {
        Join(Ada);
        _world.Delete(0, Now);

        Assert.Throws<DomainException>(() => Invite(Invitee.ForName("Ben")));
        Assert.Throws<DomainException>(() => _world.RemoveContributor(Ada, null, Now));
        Assert.Throws<DomainException>(() => _world.TransferOwnership(Ada, Now));
    }

    [Fact]
    public void AcceptingClosesEveryInvitationOfThePerson()
    {
        var accepted = Invite(Invitee.ForUser(Ada));
        Invite(Invitee.ForEmail("ada@example.com"));
        var others = InviteOthers();

        _world.AcceptInvitation(accepted.Token, Ada, "ADA@example.com", Now);

        Assert.Equal(others, _world.Invitations.Open);
    }

    [Fact]
    public void AcceptingWithoutAVerifiedEmailKeepsTheEmailInvitation()
    {
        var accepted = Invite(Invitee.ForUser(Ada));
        var byEmail = Invite(Invitee.ForEmail("ada@example.com"));

        _world.AcceptInvitation(accepted.Token, Ada, null, Now);

        Assert.Equal([byEmail], _world.Invitations.Open);
    }

    [Fact]
    public void RemovingClosesEveryInvitationOfThePersonForGood()
    {
        var byUser = Invite(Invitee.ForUser(Ada));
        var byEmail = Invite(Invitee.ForEmail("ada@example.com"));
        var accepted = Invite(Invitee.ForName("Ada"));
        _world.AcceptInvitation(accepted.Token, Ada, null, Now);
        var others = InviteOthers();
        Assert.DoesNotContain(byUser, _world.Invitations.Open);
        _world.WithdrawInvitation(byEmail.Id, Now);

        _world.RemoveContributor(Ada, "Ada@example.com", Now);

        Assert.Equal(others, _world.Invitations.Open);
        Assert.Throws<DomainException>(() => _world.RestoreInvitation(byEmail.Id, Now));
        _world.RestoreContributor(Ada, Now);
        Assert.Equal(others, _world.Invitations.Open);
    }

    private WorldInvitation[] InviteOthers() =>
        [Invite(Invitee.ForUser(UserId.New())), Invite(Invitee.ForEmail("ben@example.com")), Invite(Invitee.ForName("Ada"))];

    private WorldInvitation Invite(Invitee invitee) => _world.Invite(invitee, Owner, Now);

    private void Join(UserId user) => _world.AcceptInvitation(Invite(Invitee.ForUser(user)).Token, user, null, Now);
}
