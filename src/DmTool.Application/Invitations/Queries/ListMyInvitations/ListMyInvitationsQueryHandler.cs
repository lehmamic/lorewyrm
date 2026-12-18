using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Invitations.Queries.ListMyInvitations;

[AllowWithoutResourceAuthorization("Returns only invitations addressed to the caller.")]
public sealed class ListMyInvitationsQueryHandler(InvitationAccess invitations)
    : IQueryHandler<ListMyInvitationsQuery, IReadOnlyList<InvitationResponse>>
{
    public async ValueTask<IReadOnlyList<InvitationResponse>> Handle(ListMyInvitationsQuery query, CancellationToken cancellationToken) =>
        await invitations.ListMineAsync(cancellationToken);
}
