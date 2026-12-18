using Mediator;

namespace DmTool.Application.Invitations.Queries.GetInvitation;

public sealed record GetInvitationQuery(string Token) : IQuery<InvitationResponse>;
