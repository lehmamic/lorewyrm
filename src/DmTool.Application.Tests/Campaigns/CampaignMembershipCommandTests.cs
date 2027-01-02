using DmTool.Application.Abstractions.Mail;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Application.Campaigns.Commands.ChangeCampaignMemberRole;
using DmTool.Application.Campaigns.Commands.InviteToCampaign;
using DmTool.Application.Campaigns.Commands.RemoveCampaignMember;
using DmTool.Application.Campaigns.Commands.RestoreCampaignInvitation;
using DmTool.Application.Campaigns.Commands.RestoreCampaignMember;
using DmTool.Application.Campaigns.Commands.WithdrawCampaignInvitation;
using DmTool.Application.Campaigns.Queries.GetCampaignMembership;
using DmTool.Application.Exceptions;
using DmTool.Application.Invitations;
using DmTool.Domain;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Invitations;
using DmTool.Domain.Users;
using DmTool.Testing;
using NSubstitute;
using NSubstitute.ExceptionExtensions;

namespace DmTool.Application.Tests.Campaigns;

public sealed class CampaignMembershipCommandTests
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private readonly HandlerContext _context = new();
    private readonly User _gameMaster;
    private readonly User _player;
    private readonly Campaign _campaign;
    private readonly CampaignInvitation _invitation;

    public CampaignMembershipCommandTests()
    {
        _gameMaster = _context.Has(new UserFaker().Generate());
        _player = _context.Has(new UserFaker().Generate());
        var world = _context.Has(WorldFactory.Own(_gameMaster.Id));
        _campaign = CampaignFactory.Start(world, _gameMaster.Id);
        var joining = _campaign.Invite(Invitee.ForUser(_player.Id), CampaignRole.Player, _gameMaster.Id, _context.Clock.Now);
        _campaign.AcceptInvitation(joining.Token, _player.Id, null, _context.Clock.Now);
        _invitation = _campaign.Invite(Invitee.ForName("Cleo"), CampaignRole.Player, _gameMaster.Id, _context.Clock.Now);
        _context.Has(_campaign);
        _context.SignedIn = _gameMaster.Id;
    }

    public static TheoryData<string> Actions => ["invite", "withdraw", "restoreInvitation", "changeRole", "remove", "restoreMember"];

    [Theory]
    [MemberData(nameof(Actions))]
    public async Task PlayersMayNotManageMembers(string action)
    {
        _context.SignedIn = _player.Id;

        await Assert.ThrowsAsync<AccessDeniedException>(() => RunAsync(action));
        await _context.Campaigns.DidNotReceiveWithAnyArgs().UpdateAsync(null!, Token);
    }

    [Theory]
    [MemberData(nameof(Actions))]
    public async Task StrangersDoNotFindTheCampaign(string action)
    {
        _context.SignedIn = UserId.New();

        await Assert.ThrowsAsync<ResourceNotFoundException>(() => RunAsync(action));
    }

    [Theory]
    [MemberData(nameof(Actions))]
    public async Task ADeletedCampaignIsNotFound(string action)
    {
        _campaign.Delete(_context.Clock.Now);

        await Assert.ThrowsAsync<ResourceNotFoundException>(() => RunAsync(action));
    }

    [Fact]
    public async Task AGameMasterManagesTheMembers()
    {
        await RunAsync("invite");
        Assert.Contains(_campaign.Invitations.Open, invitation => invitation.Invitee.Email == "new@example.com");

        await RunAsync("withdraw");
        Assert.Null(_campaign.Invitations.FindOpen(_invitation.Token));
        await RunAsync("restoreInvitation");
        Assert.NotNull(_campaign.Invitations.FindOpen(_invitation.Token));

        await RunAsync("changeRole");
        Assert.Equal(CampaignRole.GameMaster, _campaign.Members.RoleOf(_player.Id));
        await RunAsync("remove");
        Assert.False(_campaign.Members.IsMember(_player.Id));
        await RunAsync("restoreMember");
        Assert.Equal(CampaignRole.GameMaster, _campaign.Members.RoleOf(_player.Id));

        await _context.Campaigns.Received(6).UpdateAsync(_campaign, Token);
    }

    [Fact]
    public async Task RemovingAMemberClosesTheInvitationToTheirEmail()
    {
        _campaign.Invite(Invitee.ForEmail(_player.Email!), CampaignRole.Player, _gameMaster.Id, _context.Clock.Now);

        await RunAsync("remove");

        Assert.Equal([_invitation], _campaign.Invitations.Open);
    }

    [Fact]
    public async Task RefusesTheEmailOfAMemberInAnyCase() =>
        await Assert.ThrowsAsync<DomainException>(() =>
            InviteAsync(new InviteeData(null, _player.Email!.ToUpperInvariant(), null)));

    [Fact]
    public async Task RefusesAUserTheCallerDoesNotKnow()
    {
        var stranger = _context.Has(new UserFaker().Generate());

        await Assert.ThrowsAsync<ResourceNotFoundException>(() => InviteAsync(new InviteeData(stranger.Id, null, null)));
    }

    [Fact]
    public async Task AnAdministratorInvitesAnyUser()
    {
        var stranger = _context.Has(new UserFaker().Generate());
        _context.CurrentUser.IsAdministrator.Returns(true);

        await InviteAsync(new InviteeData(stranger.Id, null, null));

        Assert.Contains(_campaign.Invitations.Open, invitation => invitation.Invitee.UserId == stranger.Id);
    }

    [Fact]
    public async Task AnAdministratorCannotInviteAnUnknownId()
    {
        _context.CurrentUser.IsAdministrator.Returns(true);

        await Assert.ThrowsAsync<ResourceNotFoundException>(() => InviteAsync(new InviteeData(UserId.New(), null, null)));
    }

    [Fact]
    public async Task RefusesAnUnclearInvitee()
    {
        await Assert.ThrowsAsync<InvalidInputException>(() => InviteAsync(new InviteeData(null, null, null)));
        await Assert.ThrowsAsync<InvalidInputException>(() => InviteAsync(new InviteeData(null, "a@example.com", "Ada")));
    }

    [Fact]
    public async Task InvitingByEmailMailsTheLink()
    {
        await InviteAsync(new InviteeData(null, "New@Example.com", null));

        var mail = Assert.Single(_context.Mails);
        var token = _campaign.Invitations.Open.Single(invitation => invitation.Invitee.Email == "new@example.com").Token;
        Assert.Equal("new@example.com", mail.To);
        Assert.Equal($"{_gameMaster.DisplayName} invites you to the campaign “{_campaign.Name}”", mail.Subject);
        Assert.Contains("as a player", mail.Text, StringComparison.Ordinal);
        Assert.Contains($"https://lorewyrm.example/invitations/{token.Value}", mail.Text, StringComparison.Ordinal);
    }

    [Fact]
    public async Task InvitingAKnownUserOrANameSendsNoMail()
    {
        await RunAsync("remove");
        var other = CampaignFactory.Start(WorldFactory.Own(_gameMaster.Id), _gameMaster.Id);
        var joining = other.Invite(Invitee.ForUser(_player.Id), CampaignRole.Player, _gameMaster.Id, _context.Clock.Now);
        other.AcceptInvitation(joining.Token, _player.Id, null, _context.Clock.Now);
        _context.Campaigns.ListForMemberAsync(_gameMaster.Id, Token).ReturnsForAnyArgs([_campaign, other]);

        await InviteAsync(new InviteeData(_player.Id, null, null));
        await InviteAsync(new InviteeData(null, null, "Dora"));

        Assert.Equal(3, _campaign.Invitations.Open.Count);
        Assert.Empty(_context.Mails);
    }

    [Fact]
    public async Task ADisconnectAfterSavingStillMailsTheLink()
    {
        await InviteAsync(new InviteeData(null, "new@example.com", null));

        await _context.Users.Received(1).FindByIdAsync(_gameMaster.Id, CancellationToken.None);
        await _context.Outbox.Received(1).EnqueueAsync(Arg.Any<MailMessage>(), CancellationToken.None);
    }

    public static TheoryData<Exception> OutboxFailures =>
        [new IOException("Outbox unreachable."), new OperationCanceledException()];

    [Theory]
    [MemberData(nameof(OutboxFailures))]
    public async Task AFailingOutboxDoesNotFailTheInvitation(Exception failure)
    {
        _context.Outbox.EnqueueAsync(null!, Token).ThrowsAsyncForAnyArgs(failure);

        await RunAsync("invite");

        Assert.Contains(_campaign.Invitations.Open, invitation => invitation.Invitee.Email == "new@example.com");
    }

    [Fact]
    public async Task AGameMasterSeesEmailsAndInvitations()
    {
        var membership = await MembershipAsync();

        Assert.True(membership.ViewerCanManage);
        Assert.Equal([_gameMaster.Id.Value, _player.Id.Value], membership.Members.Select(member => member.UserId));
        Assert.Equal([true, false], membership.Members.Select(member => member.IsViewer));
        Assert.Equal(_player.Email, membership.Members[1].Email);
        var invitation = Assert.Single(membership.Invitations);
        Assert.Equal("Cleo", invitation.Name);
        Assert.Equal(_invitation.Token.Value, invitation.Token);
    }

    [Fact]
    public async Task APlayerSeesNamesAndRolesOnly()
    {
        _context.SignedIn = _player.Id;

        var membership = await MembershipAsync();

        Assert.False(membership.ViewerCanManage);
        Assert.Empty(membership.Invitations);
        Assert.Equal(2, membership.Members.Count);
        Assert.All(membership.Members, member => Assert.NotNull(member.DisplayName));
        Assert.All(membership.Members, member => Assert.Null(member.Email));
    }

    [Fact]
    public async Task AStrangerDoesNotSeeTheMembers()
    {
        _context.SignedIn = UserId.New();

        await Assert.ThrowsAsync<ResourceNotFoundException>(MembershipAsync);
    }

    private Task<CampaignMembershipResponse> MembershipAsync() =>
        new GetCampaignMembershipQueryHandler(_context.Campaigns, _context.Users, _context.CurrentUser, _context.Policy)
            .Handle(new GetCampaignMembershipQuery(_campaign.Id), Token).AsTask();

    private Task<CampaignResponse> InviteAsync(InviteeData invitee, string? locale = null) =>
        new InviteToCampaignCommandHandler(
                _context.Campaigns,
                _context.Invitees,
                _context.InvitationMailer,
                _context.CampaignResponses,
                _context.CurrentUser,
                _context.Policy,
                _context.Clock)
            .Handle(new InviteToCampaignCommand(_campaign.Id, invitee, CampaignRole.Player, locale), Token).AsTask();

    private Task<CampaignResponse> RunAsync(string action) =>
        action switch
        {
            "invite" => InviteAsync(new InviteeData(null, "new@example.com", null)),
            "withdraw" => new WithdrawCampaignInvitationCommandHandler(
                    _context.Campaigns,
                    _context.Policy,
                    _context.CampaignResponses,
                    _context.Clock)
                .Handle(new WithdrawCampaignInvitationCommand(_campaign.Id, _invitation.Id), Token).AsTask(),
            "restoreInvitation" => new RestoreCampaignInvitationCommandHandler(
                    _context.Campaigns,
                    _context.Policy,
                    _context.CampaignResponses,
                    _context.Clock)
                .Handle(new RestoreCampaignInvitationCommand(_campaign.Id, _invitation.Id), Token).AsTask(),
            "changeRole" => new ChangeCampaignMemberRoleCommandHandler(
                    _context.Campaigns,
                    _context.Policy,
                    _context.CampaignResponses,
                    _context.Clock)
                .Handle(new ChangeCampaignMemberRoleCommand(_campaign.Id, _player.Id, CampaignRole.GameMaster), Token).AsTask(),
            "remove" => new RemoveCampaignMemberCommandHandler(
                    _context.Campaigns,
                    _context.Users,
                    _context.Policy,
                    _context.CampaignResponses,
                    _context.Clock)
                .Handle(new RemoveCampaignMemberCommand(_campaign.Id, _player.Id), Token).AsTask(),
            "restoreMember" => new RestoreCampaignMemberCommandHandler(
                    _context.Campaigns,
                    _context.Policy,
                    _context.CampaignResponses,
                    _context.Clock)
                .Handle(new RestoreCampaignMemberCommand(_campaign.Id, _player.Id), Token).AsTask(),
            _ => throw new ArgumentOutOfRangeException(nameof(action)),
        };
}
