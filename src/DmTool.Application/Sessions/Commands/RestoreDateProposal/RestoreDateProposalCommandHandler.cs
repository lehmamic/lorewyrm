using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Sessions.Commands.RestoreDateProposal;

public sealed class RestoreDateProposalCommandHandler(SessionEditor editor, IAuthorizationPolicy policy)
    : ICommandHandler<RestoreDateProposalCommand, SessionResponse>
{
    public async ValueTask<SessionResponse> Handle(RestoreDateProposalCommand command, CancellationToken cancellationToken) =>
        await editor.EditAsync(
            command.SessionId,
            policy,
            SessionParts.None,
            (session, now) => session.RestoreProposal(command.ProposalId, now),
            cancellationToken);
}
