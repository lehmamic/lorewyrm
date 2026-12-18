using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Invitations.Queries.GetInvitation;

[AllowWithoutResourceAuthorization("The caller is not a member yet; InvitationAccess checks the token and the invitee.")]
public sealed class GetInvitationQueryHandler(InvitationAccess invitations)
    : IQueryHandler<GetInvitationQuery, InvitationResponse>
{
    public async ValueTask<InvitationResponse> Handle(GetInvitationQuery query, CancellationToken cancellationToken) =>
        await invitations.DescribeAsync(await invitations.FindAsync(query.Token, cancellationToken), cancellationToken);
}
