using Mediator;

namespace DmTool.Application.Invitations.Queries.ListMyInvitations;

public sealed record ListMyInvitationsQuery : IQuery<IReadOnlyList<InvitationResponse>>;
