using DmTool.Application.Authorization;
using DmTool.Application.Invitations;
using DmTool.Application.Worlds;
using DmTool.Application.Worlds.Commands.ChangeWorldMemberRole;
using DmTool.Application.Worlds.Commands.InviteToWorld;
using DmTool.Application.Worlds.Commands.RemoveWorldContributor;
using DmTool.Application.Worlds.Commands.RestoreWorldContributor;
using DmTool.Application.Worlds.Commands.RestoreWorldInvitation;
using DmTool.Application.Worlds.Commands.TransferWorldOwnership;
using DmTool.Application.Worlds.Commands.WithdrawWorldInvitation;
using DmTool.Application.Worlds.Queries.GetWorldMembership;
using DmTool.Domain;
using DmTool.Domain.Authorization;
using DmTool.Domain.Invitations;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using DmTool.Testing;
using NSubstitute;

namespace DmTool.Application.Tests.Worlds;

public sealed class WorldMembershipCommandTests
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private readonly HandlerContext _context = new();
    private readonly User _owner;
    private readonly User _contributor;
    private readonly World _world;
    private readonly WorldInvitation _invitation;

    public WorldMembershipCommandTests()
    {
        _owner = _context.Has(new UserFaker().Generate());
        _contributor = _context.Has(new UserFaker().Generate());
        _world = WorldFactory.Own(_owner.Id);
        var joining = _world.Invite(Invitee.ForUser(_contributor.Id), _owner.Id, _context.Clock.Now);
        _world.AcceptInvitation(joining.Token, _contributor.Id, null, _context.Clock.Now);
        _invitation = _world.Invite(Invitee.ForEmail("cleo@example.com"), _owner.Id, _context.Clock.Now);
        _context.Has(_world);
        _context.SignedIn = _owner.Id;
    }

    public static TheoryData<string> Actions => ["invite", "withdraw", "restoreInvitation", "remove", "restoreContributor", "transfer", "changeRole"];

    [Theory]
    [MemberData(nameof(Actions))]
    public async Task ContributorsMayNotManageMembers(string action)
    {
        _context.SignedIn = _contributor.Id;

        await Assert.ThrowsAsync<AccessDeniedException>(() => RunAsync(action));
        await _context.Worlds.DidNotReceiveWithAnyArgs().UpdateAsync(null!, Token);
    }

    [Theory]
    [MemberData(nameof(Actions))]
    public async Task StrangersDoNotFindTheWorld(string action)
    {
        _context.SignedIn = UserId.New();

        await Assert.ThrowsAsync<ResourceNotFoundException>(() => RunAsync(action));
    }

    [Theory]
    [MemberData(nameof(Actions))]
    public async Task ADeletedWorldIsNotFound(string action)
    {
        _world.Delete(0, _context.Clock.Now);

        await Assert.ThrowsAsync<ResourceNotFoundException>(() => RunAsync(action));
    }

    [Fact]
    public async Task TheOwnerManagesContributorsAndHandsTheWorldOver()
    {
        await RunAsync("invite");
        Assert.Contains(_world.Invitations.Open, invitation => invitation.Invitee.Name == "Dora");

        await RunAsync("withdraw");
        Assert.Null(_world.Invitations.FindOpen(_invitation.Token));
        await RunAsync("restoreInvitation");
        Assert.NotNull(_world.Invitations.FindOpen(_invitation.Token));

        await RunAsync("remove");
        Assert.False(_world.Members.IsMember(_contributor.Id));
        await RunAsync("restoreContributor");

        var response = await RunAsync("transfer");
        Assert.Equal(_contributor.Id, _world.Members.Owner);
        Assert.Equal(WorldRole.Contributor, response.ViewerRole);
        await Assert.ThrowsAsync<AccessDeniedException>(() => RunAsync("transfer"));
    }

    [Fact]
    public async Task RemovingAContributorClosesTheInvitationToTheirEmail()
    {
        _world.Invite(Invitee.ForEmail(_contributor.Email!), _owner.Id, _context.Clock.Now);

        await RunAsync("remove");

        Assert.Equal([_invitation], _world.Invitations.Open);
    }

    [Fact]
    public async Task InvitingByEmailMailsTheLinkInTheLanguageOfTheInviter()
    {
        await InviteAsync(new InviteeData(null, "dora@example.com", null), "de");

        var mail = Assert.Single(_context.Mails);
        var token = _world.Invitations.Open.Single(invitation => invitation.Invitee.Email == "dora@example.com").Token;
        Assert.Equal("dora@example.com", mail.To);
        Assert.Equal($"{_owner.DisplayName} lädt dich zur Welt „{_world.Name}“ ein", mail.Subject);
        Assert.Contains($"https://lorewyrm.example/invitations/{token.Value}", mail.Text, StringComparison.Ordinal);
        Assert.Contains($"href=\"https://lorewyrm.example/invitations/{token.Value}\"", mail.Html, StringComparison.Ordinal);
    }

    [Fact]
    public async Task InvitingByNameOrRestoringSendsNoMail()
    {
        await RunAsync("invite");
        await RunAsync("withdraw");
        await RunAsync("restoreInvitation");

        Assert.Empty(_context.Mails);
    }

    [Fact]
    public async Task OnlyTheOwnerSeesEmailsAndInvitations()
    {
        var asOwner = await MembershipAsync();
        _context.SignedIn = _contributor.Id;
        var asContributor = await MembershipAsync();

        Assert.True(asOwner.ViewerCanManage);
        Assert.Equal([WorldRole.Owner, WorldRole.Contributor], asOwner.Members.Select(member => member.Role));
        Assert.All(asOwner.Members, member => Assert.NotNull(member.Email));
        Assert.Equal("cleo@example.com", Assert.Single(asOwner.Invitations).Email);
        Assert.False(asContributor.ViewerCanManage);
        Assert.All(asContributor.Members, member => Assert.Null(member.Email));
        Assert.Empty(asContributor.Invitations);
    }

    [Fact]
    public async Task TheOwnerSeesInheritedMembersWithTheirCampaigns()
    {
        var player = _context.Has(new UserFaker().Generate());
        InheritFrom(("Shadows of Sharn", [_owner.Id, player.Id]), ("Ashes", [_owner.Id, player.Id, _contributor.Id]));

        var members = (await MembershipAsync()).Members;

        Assert.Equal([_owner.Id.Value, _contributor.Id.Value, player.Id.Value], members.Select(member => member.UserId));
        Assert.Equal([false, false, true], members.Select(member => member.IsInherited));
        Assert.Equal(WorldRole.Reader, members[2].Role);
        Assert.Equal(["Ashes", "Shadows of Sharn"], members[2].Campaigns.Select(campaign => campaign.Name));
        Assert.Empty(members[1].Campaigns);
    }

    [Fact]
    public async Task OthersSeeOnlyTheNamesOfTheirOwnCampaigns()
    {
        var (player, other) = (_context.Has(new UserFaker().Generate()), _context.Has(new UserFaker().Generate()));
        InheritFrom(("Shadows of Sharn", [_owner.Id, player.Id]), ("Ashes", [_owner.Id, player.Id, other.Id]));
        _context.SignedIn = other.Id;

        var members = (await MembershipAsync()).Members;

        Assert.Equal(["Ashes"], members.Single(member => member.UserId == player.Id.Value).Campaigns.Select(campaign => campaign.Name));
        _context.SignedIn = _contributor.Id;
        var seen = (await MembershipAsync()).Members.Single(member => member.UserId == player.Id.Value);
        Assert.True(seen.IsInherited);
        Assert.Empty(seen.Campaigns);
    }

    [Fact]
    public async Task OnlyTheOwnerMakesAnInheritedMemberDirect()
    {
        var player = _context.Has(new UserFaker().Generate());
        var world = InheritFrom(("Ashes", [_owner.Id, player.Id]));
        _context.SignedIn = player.Id;
        await Assert.ThrowsAsync<AccessDeniedException>(() => ChangeRoleAsync(player.Id, WorldRole.Contributor));

        _context.SignedIn = _owner.Id;
        await ChangeRoleAsync(player.Id, WorldRole.Reader);

        Assert.True(world.Members.IsDirectMember(player.Id));
        await _context.Worlds.Received(1).UpdateAsync(world, Token);
        await Assert.ThrowsAsync<DomainException>(() => ChangeRoleAsync(player.Id, WorldRole.Owner));
    }

    private World InheritFrom(params (string Name, UserId[] Members)[] parties)
    {
        var campaigns = parties
            .Select(party => _context.Has(CampaignFactory.With(
                CampaignFactory.Start(_world, party.Members[0], party.Name),
                CampaignMembers.Restore(party.Members.Select((user, index) =>
                    KeyValuePair.Create(user, index == 0 ? CampaignRole.GameMaster : CampaignRole.Player))))))
            .ToArray();
        return _context.Has(WorldFactory.InheritingFrom(_world, campaigns));
    }

    private Task<WorldResponse> ChangeRoleAsync(UserId user, WorldRole role) =>
        new ChangeWorldMemberRoleCommandHandler(
            _context.Worlds,
            _context.Users,
            _context.Policy,
            _context.WorldResponses,
            _context.Clock)
            .Handle(new ChangeWorldMemberRoleCommand(_world.Id, user, role), Token).AsTask();

    private Task<WorldMembershipResponse> MembershipAsync() =>
        new GetWorldMembershipQueryHandler(_context.Worlds, _context.Campaigns, _context.Users, _context.CurrentUser, _context.Policy)
            .Handle(new GetWorldMembershipQuery(_world.Id), Token).AsTask();

    private Task<WorldResponse> InviteAsync(InviteeData invitee, string? locale = null) =>
        new InviteToWorldCommandHandler(
                _context.Worlds,
                _context.Invitees,
                _context.InvitationMailer,
                _context.WorldResponses,
                _context.CurrentUser,
                _context.Policy,
                _context.Clock)
            .Handle(new InviteToWorldCommand(_world.Id, invitee, locale), Token).AsTask();

    private Task<WorldResponse> RunAsync(string action) =>
        action switch
        {
            "invite" => InviteAsync(new InviteeData(null, null, "Dora")),
            "withdraw" => new WithdrawWorldInvitationCommandHandler(
                _context.Worlds,
                _context.Policy,
                _context.WorldResponses,
                _context.Clock)
                .Handle(new WithdrawWorldInvitationCommand(_world.Id, _invitation.Id), Token).AsTask(),
            "restoreInvitation" => new RestoreWorldInvitationCommandHandler(
                _context.Worlds,
                _context.Policy,
                _context.WorldResponses,
                _context.Clock)
                .Handle(new RestoreWorldInvitationCommand(_world.Id, _invitation.Id), Token).AsTask(),
            "remove" => new RemoveWorldContributorCommandHandler(
                _context.Worlds,
                _context.Users,
                _context.Policy,
                _context.WorldResponses,
                _context.Clock)
                .Handle(new RemoveWorldContributorCommand(_world.Id, _contributor.Id), Token).AsTask(),
            "restoreContributor" => new RestoreWorldContributorCommandHandler(
                _context.Worlds,
                _context.Policy,
                _context.WorldResponses,
                _context.Clock)
                .Handle(new RestoreWorldContributorCommand(_world.Id, _contributor.Id), Token).AsTask(),
            "changeRole" => ChangeRoleAsync(_contributor.Id, WorldRole.Reader),
            "transfer" => new TransferWorldOwnershipCommandHandler(
                _context.Worlds,
                _context.Policy,
                _context.WorldResponses,
                _context.Clock)
                .Handle(new TransferWorldOwnershipCommand(_world.Id, _contributor.Id), Token).AsTask(),
            _ => throw new ArgumentOutOfRangeException(nameof(action)),
        };
}
