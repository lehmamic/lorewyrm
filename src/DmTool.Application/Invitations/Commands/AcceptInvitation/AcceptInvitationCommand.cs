using Mediator;

namespace DmTool.Application.Invitations.Commands.AcceptInvitation;

public sealed record AcceptInvitationCommand(string Token) : ICommand<InvitationResponse>;
