using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Sessions.Commands.OpenDatePoll;

public sealed class OpenDatePollCommandHandler(SessionEditor editor, IAuthorizationPolicy policy)
    : ICommandHandler<OpenDatePollCommand, SessionResponse>
{
    public async ValueTask<SessionResponse> Handle(OpenDatePollCommand command, CancellationToken cancellationToken) =>
        await editor.EditAsync(
            command.SessionId,
            policy,
            SessionParts.ScheduleAndProposals,
            (session, now) => session.OpenPoll(command.Dates, now),
            cancellationToken);
}
