using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Sessions.Commands.AddDateProposal;

public sealed class AddDateProposalCommandHandler(SessionEditor editor, IAuthorizationPolicy policy)
    : ICommandHandler<AddDateProposalCommand, SessionResponse>
{
    public async ValueTask<SessionResponse> Handle(AddDateProposalCommand command, CancellationToken cancellationToken) =>
        await editor.EditAsync(
            command.SessionId,
            policy,
            SessionParts.None,
            (session, now) => session.AddProposal(command.Date, now),
            cancellationToken);
}
