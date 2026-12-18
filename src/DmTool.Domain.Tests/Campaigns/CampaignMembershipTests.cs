using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Invitations;
using DmTool.Domain.Users;
using DmTool.Testing;
using NodaTime;

namespace DmTool.Domain.Tests.Campaigns;

public sealed class CampaignMembershipTests
{
    private static readonly UserId GameMaster = UserId.New();
    private static readonly UserId Ada = UserId.New();
    private static readonly Instant Now = WorldFactory.CreatedAt;
    private static readonly Instant TooLate = Now + MembershipLimits.UndoWindow + Duration.FromSeconds(1);

    private readonly Campaign _campaign = CampaignFactory.Start(WorldFactory.Own(GameMaster), GameMaster);

    [Theory]
    [InlineData(CampaignRole.Player)]
    [InlineData(CampaignRole.GameMaster)]
    public void AcceptingGivesTheInvitedRoleAndUsesTheInvitationUp(CampaignRole role)
    {
        var invitation = Invite(Invitee.ForEmail("ada@example.com"), role);

        _campaign.AcceptInvitation(invitation.Token, Ada, null, Now);

        Assert.Equal(role, _campaign.Members.RoleOf(Ada));
        Assert.Empty(_campaign.Invitations.Open);
        Assert.Throws<DomainException>(() => _campaign.AcceptInvitation(invitation.Token, UserId.New(), null, Now));
    }

    [Fact]
    public void AUserInvitationIsOnlyForThatUser()
    {
        var invitation = Invite(Invitee.ForUser(Ada));

        Assert.Throws<DomainException>(() => _campaign.AcceptInvitation(invitation.Token, UserId.New(), null, Now));
        Assert.Throws<DomainException>(() => _campaign.DeclineInvitation(invitation.Token, UserId.New(), Now));
        Assert.Single(_campaign.Invitations.Open);
    }

    [Fact]
    public void AMemberWhoOpensTheLinkDoesNotUseItUp()
    {
        var invitation = Invite(Invitee.ForName("Ada"));

        Assert.Throws<DomainException>(() => _campaign.AcceptInvitation(invitation.Token, GameMaster, null, Now));

        Assert.Single(_campaign.Invitations.Open);
        Assert.Equal(CampaignRole.GameMaster, _campaign.Members.RoleOf(GameMaster));
    }

    [Fact]
    public void DecliningClosesTheInvitation()
    {
        var invitation = Invite(Invitee.ForName("Ada"));

        _campaign.DeclineInvitation(invitation.Token, Ada, Now);

        Assert.Empty(_campaign.Invitations.Open);
        Assert.False(_campaign.Members.IsMember(Ada));
    }

    [Fact]
    public void RefusesASecondOpenInvitationForTheSamePerson()
    {
        Invite(Invitee.ForEmail("ada@example.com"));
        Invite(Invitee.ForUser(Ada));
        Invite(Invitee.ForName("Ben"));

        Assert.Throws<DomainException>(() => Invite(Invitee.ForEmail("ADA@example.com")));
        Assert.Throws<DomainException>(() => Invite(Invitee.ForUser(Ada)));
        Invite(Invitee.ForName("Ben"));
        Assert.Equal(4, _campaign.Invitations.Open.Count);
    }

    [Fact]
    public void RefusesToInviteAMember() => Assert.Throws<DomainException>(() => Invite(Invitee.ForUser(GameMaster)));

    [Fact]
    public void RefusesAnUnknownRole() =>
        Assert.Throws<DomainException>(() => Invite(Invitee.ForName("Ada"), (CampaignRole)42));

    [Fact]
    public void LimitsTheOpenInvitations()
    {
        for (var index = 0; index < MembershipLimits.MaxOpenInvitations; index++)
        {
            Invite(Invitee.ForName($"Player {index}"));
        }

        Assert.Throws<DomainException>(() => Invite(Invitee.ForName("One too many")));
    }

    [Fact]
    public void AWithdrawnInvitationCannotBeAcceptedButRestored()
    {
        var invitation = Invite(Invitee.ForName("Ada"));

        _campaign.WithdrawInvitation(invitation.Id, Now);
        Assert.Throws<DomainException>(() => _campaign.AcceptInvitation(invitation.Token, Ada, null, Now));

        _campaign.RestoreInvitation(invitation.Id, Now + MembershipLimits.UndoWindow);
        _campaign.AcceptInvitation(invitation.Token, Ada, null, Now);
        Assert.True(_campaign.Members.IsMember(Ada));
    }

    [Fact]
    public void AWithdrawnInvitationExpires()
    {
        var invitation = Invite(Invitee.ForName("Ada"));
        _campaign.WithdrawInvitation(invitation.Id, Now);

        Assert.Throws<DomainException>(() => _campaign.RestoreInvitation(invitation.Id, TooLate));
        Assert.Empty(_campaign.Invitations.Withdrawn);
    }

    [Fact]
    public void ChangesTheRoleOfAMemberOnly()
    {
        Join(Ada);

        _campaign.ChangeMemberRole(Ada, CampaignRole.GameMaster, Now);

        Assert.Equal(CampaignRole.GameMaster, _campaign.Members.RoleOf(Ada));
        Assert.Throws<DomainException>(() => _campaign.ChangeMemberRole(UserId.New(), CampaignRole.Player, Now));
        Assert.Throws<DomainException>(() => _campaign.ChangeMemberRole(Ada, (CampaignRole)42, Now));
    }

    [Fact]
    public void KeepsTheLastGameMaster()
    {
        Join(Ada);

        Assert.Throws<DomainException>(() => _campaign.ChangeMemberRole(GameMaster, CampaignRole.Player, Now));
        Assert.Throws<DomainException>(() => _campaign.RemoveMember(GameMaster, null, Now));
        Assert.Empty(_campaign.RemovedMembers);
    }

    [Fact]
    public void RemovesAndRestoresAMemberWithTheRole()
    {
        Join(Ada, CampaignRole.GameMaster);

        _campaign.RemoveMember(Ada, null, Now);
        Assert.False(_campaign.Members.IsMember(Ada));

        _campaign.RestoreMember(Ada, Now + MembershipLimits.UndoWindow);
        Assert.Equal(CampaignRole.GameMaster, _campaign.Members.RoleOf(Ada));
        Assert.Empty(_campaign.RemovedMembers);
    }

    [Fact]
    public void RestoresNobodyElseAndNotTooLate()
    {
        Join(Ada);
        _campaign.RemoveMember(Ada, null, Now);

        Assert.Throws<DomainException>(() => _campaign.RestoreMember(UserId.New(), Now));
        Assert.Throws<DomainException>(() => _campaign.RestoreMember(Ada, TooLate));
        Assert.Throws<DomainException>(() => _campaign.RemoveMember(Ada, null, Now));
    }

    [Fact]
    public void ADeletedCampaignTakesNoMembershipChanges()
    {
        var invitation = Invite(Invitee.ForName("Ada"));
        _campaign.Delete(Now);

        Assert.Throws<DomainException>(() => Invite(Invitee.ForName("Ben")));
        Assert.Throws<DomainException>(() => _campaign.AcceptInvitation(invitation.Token, Ada, null, Now));
        Assert.Throws<DomainException>(() => _campaign.WithdrawInvitation(invitation.Id, Now));
        Assert.Throws<DomainException>(() => _campaign.RemoveMember(GameMaster, null, Now));
    }

    [Fact]
    public void AcceptingClosesEveryInvitationOfThePerson()
    {
        var accepted = Invite(Invitee.ForUser(Ada));
        Invite(Invitee.ForEmail("ada@example.com"));
        var others = InviteOthers();

        _campaign.AcceptInvitation(accepted.Token, Ada, "ADA@example.com", Now);

        Assert.Equal(others, _campaign.Invitations.Open);
    }

    [Fact]
    public void AcceptingWithoutAVerifiedEmailKeepsTheEmailInvitation()
    {
        var accepted = Invite(Invitee.ForUser(Ada));
        var byEmail = Invite(Invitee.ForEmail("ada@example.com"));

        _campaign.AcceptInvitation(accepted.Token, Ada, null, Now);

        Assert.Equal([byEmail], _campaign.Invitations.Open);
    }

    [Fact]
    public void RemovingClosesEveryInvitationOfThePersonForGood()
    {
        var byUser = Invite(Invitee.ForUser(Ada));
        var byEmail = Invite(Invitee.ForEmail("ada@example.com"));
        var accepted = Invite(Invitee.ForName("Ada"));
        _campaign.AcceptInvitation(accepted.Token, Ada, null, Now);
        var others = InviteOthers();
        Assert.DoesNotContain(byUser, _campaign.Invitations.Open);
        _campaign.WithdrawInvitation(byEmail.Id, Now);

        _campaign.RemoveMember(Ada, "Ada@example.com", Now);

        Assert.Equal(others, _campaign.Invitations.Open);
        Assert.Throws<DomainException>(() => _campaign.RestoreInvitation(byEmail.Id, Now));
        _campaign.RestoreMember(Ada, Now);
        Assert.Equal(others, _campaign.Invitations.Open);
    }

    private CampaignInvitation[] InviteOthers() =>
        [Invite(Invitee.ForUser(UserId.New())), Invite(Invitee.ForEmail("ben@example.com")), Invite(Invitee.ForName("Ada"))];

    private CampaignInvitation Invite(Invitee invitee, CampaignRole role = CampaignRole.Player) =>
        _campaign.Invite(invitee, role, GameMaster, Now);

    private void Join(UserId user, CampaignRole role = CampaignRole.Player) =>
        _campaign.AcceptInvitation(Invite(Invitee.ForUser(user), role).Token, user, null, Now);
}
