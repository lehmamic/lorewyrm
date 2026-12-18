using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Sessions.Commands.VoteOnDate;

public sealed class VoteOnDateCommandHandler(SessionEditor editor, IAuthorizationPolicy policy)
    : ICommandHandler<VoteOnDateCommand, SessionResponse>
{
    public async ValueTask<SessionResponse> Handle(VoteOnDateCommand command, CancellationToken cancellationToken) =>
        await editor.PlayAsync(
            command.SessionId,
            policy,
            (session, player, now) => session.Vote(command.ProposalId, player, command.Vote, now),
            cancellationToken);
}
