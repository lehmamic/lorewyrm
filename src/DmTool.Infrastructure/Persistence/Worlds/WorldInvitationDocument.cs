using DmTool.Domain.Invitations;
using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Worlds;

internal sealed record WorldInvitationDocument(
    InvitationId Id,
    string Token,
    UserId? UserId,
    string? Email,
    string? Name,
    UserId InvitedBy,
    Instant InvitedAt,
    Instant? WithdrawnAt)
{
    public static WorldInvitationDocument From(WorldInvitation invitation, Instant? withdrawnAt) =>
        new(
            invitation.Id,
            invitation.Token.Value,
            invitation.Invitee.UserId,
            invitation.Invitee.Email,
            invitation.Invitee.Name,
            invitation.InvitedBy,
            invitation.InvitedAt,
            withdrawnAt);

    public static IReadOnlyList<WorldInvitationDocument> FromBook(InvitationBook<WorldInvitation> book) =>
    [
        .. book.Open.Select(invitation => From(invitation, null)),
        .. book.Withdrawn.Select(entry => From(entry.Invitation, entry.WithdrawnAt)),
    ];

    public static InvitationBook<WorldInvitation> ToBook(IReadOnlyList<WorldInvitationDocument> documents) =>
        InvitationBook<WorldInvitation>.Restore(
            documents.Where(document => document.WithdrawnAt is null).Select(document => document.ToInvitation()),
            documents.Where(document => document.WithdrawnAt is not null).Select(document =>
                new WithdrawnInvitation<WorldInvitation>(document.ToInvitation(), document.WithdrawnAt!.Value)));

    private WorldInvitation ToInvitation() =>
        new(Id, InvitationToken.From(Token), Invitee.Restore(UserId, Email, Name), InvitedBy, InvitedAt);
}
