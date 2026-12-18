using DmTool.Domain.Authorization;
using DmTool.Domain.Invitations;
using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Campaigns;

internal sealed record CampaignInvitationDocument(
    InvitationId Id,
    string Token,
    UserId? UserId,
    string? Email,
    string? Name,
    CampaignRole Role,
    UserId InvitedBy,
    Instant InvitedAt,
    Instant? WithdrawnAt)
{
    public static CampaignInvitationDocument From(CampaignInvitation invitation, Instant? withdrawnAt) =>
        new(
            invitation.Id,
            invitation.Token.Value,
            invitation.Invitee.UserId,
            invitation.Invitee.Email,
            invitation.Invitee.Name,
            invitation.Role,
            invitation.InvitedBy,
            invitation.InvitedAt,
            withdrawnAt);

    public static IReadOnlyList<CampaignInvitationDocument> FromBook(InvitationBook<CampaignInvitation> book) =>
    [
        .. book.Open.Select(invitation => From(invitation, null)),
        .. book.Withdrawn.Select(entry => From(entry.Invitation, entry.WithdrawnAt)),
    ];

    public static InvitationBook<CampaignInvitation> ToBook(IReadOnlyList<CampaignInvitationDocument> documents) =>
        InvitationBook<CampaignInvitation>.Restore(
            documents.Where(document => document.WithdrawnAt is null).Select(document => document.ToInvitation()),
            documents.Where(document => document.WithdrawnAt is not null).Select(document =>
                new WithdrawnInvitation<CampaignInvitation>(document.ToInvitation(), document.WithdrawnAt!.Value)));

    private CampaignInvitation ToInvitation() =>
        new(Id, InvitationToken.From(Token), Invitee.Restore(UserId, Email, Name), Role, InvitedBy, InvitedAt);
}
