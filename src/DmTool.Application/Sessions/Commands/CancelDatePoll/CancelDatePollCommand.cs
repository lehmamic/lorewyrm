using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Sessions.Commands.CancelDatePoll;

public sealed record CancelDatePollCommand(SessionId SessionId) : ICommand<SessionResponse>;
