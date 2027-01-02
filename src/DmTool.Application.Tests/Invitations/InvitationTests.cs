using DmTool.Application.Authorization;
using DmTool.Application.Invitations;
using DmTool.Application.Invitations.Commands.AcceptInvitation;
using DmTool.Application.Invitations.Commands.DeclineInvitation;
using DmTool.Application.Invitations.Queries.GetInvitation;
using DmTool.Application.Invitations.Queries.ListKnownPeople;
using DmTool.Application.Invitations.Queries.ListMyInvitations;
using DmTool.Domain;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Invitations;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using DmTool.Testing;
using NSubstitute;

namespace DmTool.Application.Tests.Invitations;

public sealed class InvitationTests
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private readonly HandlerContext _context = new();
    private readonly User _host;
    private readonly User _guest;
    private readonly World _world;
    private readonly Campaign _campaign;

    public InvitationTests()
    {
        _host = _context.Has(new UserFaker().Generate());
        _guest = _context.Has(new UserFaker().Generate());
        _world = _context.Has(WorldFactory.Own(_host.Id));
        _campaign = _context.Has(CampaignFactory.Start(_world, _host.Id));
        _context.SignedIn = _guest.Id;
        _context.CurrentUser.Email.Returns("Guest@Example.com");
    }

    [Fact]
    public async Task ListsInvitationsToTheUserAccount()
    {
        InviteToCampaign(Invitee.ForUser(_guest.Id));
        InviteToCampaign(Invitee.ForUser(UserId.New()));

        var invitation = Assert.Single(await ListMineAsync());

        Assert.Equal(InvitationKind.Campaign, invitation.Kind);
        Assert.Equal(_campaign.Name, invitation.TargetName);
        Assert.Equal(CampaignRole.Player, invitation.Role);
        Assert.Equal(_host.DisplayName, invitation.InvitedBy);
        Assert.False(invitation.ViewerIsMember);
    }

    [Theory]
    [InlineData(true, 2)]
    [InlineData(false, 0)]
    public async Task ListsInvitationsByEmailOnlyWhenTheEmailIsVerified(bool verified, int expected)
    {
        _context.CurrentUser.IsEmailVerified.Returns(verified);
        InviteToCampaign(Invitee.ForEmail("guest@example.com"));
        _world.Invite(Invitee.ForEmail("GUEST@example.com"), _host.Id, _context.Clock.Now);
        InviteToCampaign(Invitee.ForEmail("other@example.com"));
        InviteToCampaign(Invitee.ForName("Guest"));

        Assert.Equal(expected, (await ListMineAsync()).Count);
        await _context.Campaigns.Received(1).ListByInviteeAsync(_guest.Id, verified ? "guest@example.com" : null, Token);
    }

    [Fact]
    public async Task AcceptsACampaignInvitationByLink()
    {
        var invitation = InviteToCampaign(Invitee.ForName("Guest"), CampaignRole.GameMaster);

        var accepted = await AcceptAsync(invitation.Token.Value);

        Assert.True(accepted.ViewerIsMember);
        Assert.Equal(_campaign.Id.Value, accepted.TargetId);
        Assert.Equal(CampaignRole.GameMaster, _campaign.Members.RoleOf(_guest.Id));
        await _context.Campaigns.Received(1).UpdateAsync(_campaign, Token);
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => AcceptAsync(invitation.Token.Value));
    }

    [Fact]
    public async Task AcceptsAWorldInvitationByLink()
    {
        var invitation = _world.Invite(Invitee.ForEmail("guest@example.com"), _host.Id, _context.Clock.Now);

        var accepted = await AcceptAsync(invitation.Token.Value);

        Assert.Equal(InvitationKind.World, accepted.Kind);
        Assert.Null(accepted.Role);
        Assert.Equal(WorldRole.Contributor, _world.Members.RoleOf(_guest.Id));
        await _context.Worlds.Received(1).UpdateAsync(_world, Token);
    }

    [Fact]
    public async Task AnInheritedMemberStillSeesAndAcceptsAWorldInvitation()
    {
        _world.Invite(Invitee.ForUser(_guest.Id), _host.Id, _context.Clock.Now);
        var campaign = CampaignFactory.With(_campaign, _campaign.Members.With(_guest.Id, CampaignRole.Player));
        var world = _context.Has(WorldFactory.InheritingFrom(_world, campaign));

        var invitation = Assert.Single(await ListMineAsync());
        Assert.False(invitation.ViewerIsMember);
        await AcceptAsync(invitation.Token);

        Assert.Equal(WorldRole.Contributor, world.Members.RoleOf(_guest.Id));
    }

    [Theory]
    [InlineData(true, 0)]
    [InlineData(false, 1)]
    public async Task AcceptingClosesAnEmailInvitationOnlyWhenTheEmailIsVerified(bool verified, int expected)
    {
        _context.CurrentUser.IsEmailVerified.Returns(verified);
        var toCampaign = InviteToCampaign(Invitee.ForUser(_guest.Id));
        InviteToCampaign(Invitee.ForEmail("guest@example.com"));
        var toWorld = _world.Invite(Invitee.ForUser(_guest.Id), _host.Id, _context.Clock.Now);
        _world.Invite(Invitee.ForEmail("guest@example.com"), _host.Id, _context.Clock.Now);

        await AcceptAsync(toCampaign.Token.Value);
        await AcceptAsync(toWorld.Token.Value);

        Assert.Equal(expected, _campaign.Invitations.Open.Count);
        Assert.Equal(expected, _world.Invitations.Open.Count);
    }

    [Fact]
    public async Task AnInvitationToAnotherUserIsNotFound()
    {
        var invitation = InviteToCampaign(Invitee.ForUser(UserId.New()));

        await Assert.ThrowsAsync<ResourceNotFoundException>(() => GetAsync(invitation.Token.Value));
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => AcceptAsync(invitation.Token.Value));
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => DeclineAsync(invitation.Token.Value));
        Assert.Single(_campaign.Invitations.Open);
    }

    [Fact]
    public async Task UnknownMalformedWithdrawnAndDeletedAreNotFound()
    {
        var withdrawn = InviteToCampaign(Invitee.ForName("Ada"));
        _campaign.WithdrawInvitation(withdrawn.Id, _context.Clock.Now);
        _context.Campaigns.FindByInvitationTokenAsync(withdrawn.Token, Arg.Any<CancellationToken>()).Returns(_campaign);

        await Assert.ThrowsAsync<ResourceNotFoundException>(() => GetAsync("nope"));
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => GetAsync(InvitationToken.New().Value));
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => GetAsync(withdrawn.Token.Value));

        var open = InviteToCampaign(Invitee.ForName("Ben"));
        _campaign.Delete(_context.Clock.Now);
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => GetAsync(open.Token.Value));
    }

    [Fact]
    public async Task AMemberSeesTheInvitationButDoesNotUseItUp()
    {
        var invitation = InviteToCampaign(Invitee.ForName("Guest"));
        _context.SignedIn = _host.Id;

        Assert.True((await GetAsync(invitation.Token.Value)).ViewerIsMember);
        await Assert.ThrowsAsync<DomainException>(() => AcceptAsync(invitation.Token.Value));
        await Assert.ThrowsAsync<DomainException>(() => DeclineAsync(invitation.Token.Value));
        Assert.Single(_campaign.Invitations.Open);
    }

    [Fact]
    public async Task DecliningRemovesTheInvitation()
    {
        var invitation = InviteToCampaign(Invitee.ForUser(_guest.Id));

        await DeclineAsync(invitation.Token.Value);

        Assert.Empty(_campaign.Invitations.Open);
        Assert.False(_campaign.Members.IsMember(_guest.Id));
        await _context.Campaigns.Received(1).UpdateAsync(_campaign, Token);
    }

    [Fact]
    public async Task KnownPeopleShareACampaignOrWorldWithTheCaller()
    {
        _context.Has(new UserFaker().Generate());
        await AcceptAsync(InviteToCampaign(Invitee.ForName("Guest")).Token.Value);

        var known = await ListKnownPeopleAsync();

        Assert.Equal([_host.Id.Value], known.Select(person => person.UserId));
    }

    [Fact]
    public async Task AnAdministratorKnowsEveryoneElse()
    {
        var stranger = _context.Has(new UserFaker().Generate());
        _context.CurrentUser.IsAdministrator.Returns(true);

        var known = await ListKnownPeopleAsync();

        Assert.Equal(
            new[] { _host, stranger }.Select(user => user.Id.Value).Order(),
            known.Select(person => person.UserId).Order());
    }

    private Task<IReadOnlyList<KnownPersonResponse>> ListKnownPeopleAsync() =>
        new ListKnownPeopleQueryHandler(_context.KnownPeople).Handle(new ListKnownPeopleQuery(), Token).AsTask();

    private CampaignInvitation InviteToCampaign(Invitee invitee, CampaignRole role = CampaignRole.Player) =>
        _campaign.Invite(invitee, role, _host.Id, _context.Clock.Now);

    private Task<IReadOnlyList<InvitationResponse>> ListMineAsync() =>
        new ListMyInvitationsQueryHandler(_context.Invitations).Handle(new ListMyInvitationsQuery(), Token).AsTask();

    private Task<InvitationResponse> GetAsync(string token) =>
        new GetInvitationQueryHandler(_context.Invitations).Handle(new GetInvitationQuery(token), Token).AsTask();

    private Task<InvitationResponse> AcceptAsync(string token) =>
        new AcceptInvitationCommandHandler(
                _context.Invitations, _context.Campaigns, _context.Worlds, _context.CurrentUser, _context.Clock)
            .Handle(new AcceptInvitationCommand(token), Token).AsTask();

    private Task<string> DeclineAsync(string token) =>
        new DeclineInvitationCommandHandler(
                _context.Invitations, _context.Campaigns, _context.Worlds, _context.CurrentUser, _context.Clock)
            .Handle(new DeclineInvitationCommand(token), Token).AsTask();
}
