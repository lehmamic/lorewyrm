using Mediator;

namespace DmTool.Application.Invitations.Commands.DeclineInvitation;

public sealed record DeclineInvitationCommand(string Token) : ICommand<string>;
