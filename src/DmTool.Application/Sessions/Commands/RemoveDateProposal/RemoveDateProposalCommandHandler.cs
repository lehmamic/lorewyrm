using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Sessions.Commands.RemoveDateProposal;

public sealed class RemoveDateProposalCommandHandler(SessionEditor editor, IAuthorizationPolicy policy)
    : ICommandHandler<RemoveDateProposalCommand, SessionResponse>
{
    public async ValueTask<SessionResponse> Handle(RemoveDateProposalCommand command, CancellationToken cancellationToken) =>
        await editor.EditAsync(
            command.SessionId,
            policy,
            SessionParts.None,
            (session, now) => session.RemoveProposal(command.ProposalId, now),
            cancellationToken);
}
