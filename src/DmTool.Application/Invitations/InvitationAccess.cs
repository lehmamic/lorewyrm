using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Invitations;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;

namespace DmTool.Application.Invitations;

public sealed class InvitationAccess(
    ICampaignRepository campaigns,
    IWorldRepository worlds,
    IUserRepository users,
    ICurrentUser currentUser)
{
    public async Task<InvitationTarget> FindAsync(string value, CancellationToken cancellationToken)
    {
        if (!InvitationToken.TryFrom(value, out var token))
        {
            throw NotFound();
        }

        if (await campaigns.FindByInvitationTokenAsync(token, cancellationToken) is { IsDeleted: false } campaign
            && MayAnswer(campaign.Invitations.FindOpen(token)))
        {
            return new InvitationTarget(token, campaign, null);
        }

        if (await worlds.FindByInvitationTokenAsync(token, cancellationToken) is { IsDeleted: false } world
            && MayAnswer(world.Invitations.FindOpen(token)))
        {
            return new InvitationTarget(token, null, world);
        }

        throw NotFound();
    }

    public async Task<IReadOnlyList<InvitationResponse>> ListMineAsync(CancellationToken cancellationToken)
    {
        var user = currentUser.Id;
        var email = currentUser is { IsEmailVerified: true, Email: { } address } ? Invitee.NormalizeEmail(address) : null;

        var fromCampaigns = (await campaigns.ListByInviteeAsync(user, email, cancellationToken))
            .Where(campaign => !campaign.Members.IsMember(user))
            .SelectMany(campaign => campaign.Invitations.Open
                .Where(invitation => IsAddressedTo(invitation.Invitee, user, email))
                .Select(invitation => (Invitation: (Invitation)invitation, Response: ToResponse(campaign, invitation))));
        var fromWorlds = (await worlds.ListByInviteeAsync(user, email, cancellationToken))
            .Where(world => !world.Members.IsMember(user))
            .SelectMany(world => world.Invitations.Open
                .Where(invitation => IsAddressedTo(invitation.Invitee, user, email))
                .Select(invitation => (Invitation: (Invitation)invitation, Response: ToResponse(world, invitation))));

        var mine = fromCampaigns.Concat(fromWorlds).OrderByDescending(entry => entry.Invitation.InvitedAt).ToList();
        var inviters = await NamesAsync([.. mine.Select(entry => entry.Invitation.InvitedBy).Distinct()], cancellationToken);

        return [.. mine.Select(entry => entry.Response with { InvitedBy = inviters.GetValueOrDefault(entry.Invitation.InvitedBy) })];
    }

    public async Task<InvitationResponse> DescribeAsync(InvitationTarget target, CancellationToken cancellationToken)
    {
        var (invitation, response) = target switch
        {
            { Campaign: { } campaign } when campaign.Invitations.FindOpen(target.Token) is { } open =>
                ((Invitation)open, ToResponse(campaign, open)),
            { World: { } world } when world.Invitations.FindOpen(target.Token) is { } open =>
                ((Invitation)open, ToResponse(world, open)),
            _ => throw NotFound(),
        };
        var inviters = await NamesAsync([invitation.InvitedBy], cancellationToken);

        return response with { InvitedBy = inviters.GetValueOrDefault(invitation.InvitedBy) };
    }

    private static bool IsAddressedTo(Invitee invitee, UserId user, string? email) =>
        invitee.UserId == user || (email is not null && invitee.Email == email);

    private static ResourceNotFoundException NotFound() => new("invitation");

    private bool MayAnswer(Invitation? invitation) => invitation?.Invitee.MayAccept(currentUser.Id) == true;

    private InvitationResponse ToResponse(Campaign campaign, CampaignInvitation invitation) =>
        new(
            invitation.Token.Value,
            InvitationKind.Campaign,
            campaign.Id.Value,
            campaign.Name,
            invitation.Role,
            InvitedBy: null,
            campaign.Members.IsMember(currentUser.Id));

    private InvitationResponse ToResponse(World world, WorldInvitation invitation) =>
        new(
            invitation.Token.Value,
            InvitationKind.World,
            world.Id.Value,
            world.Name,
            Role: null,
            InvitedBy: null,
            world.Members.IsMember(currentUser.Id));

    private async Task<Dictionary<UserId, string?>> NamesAsync(
        IReadOnlyCollection<UserId> ids, CancellationToken cancellationToken) =>
        (await users.FindByIdsAsync(ids, cancellationToken)).ToDictionary(user => user.Id, user => user.DisplayName);
}
