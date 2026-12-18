using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Sessions.Commands.ReopenDatePoll;

public sealed record ReopenDatePollCommand(SessionId SessionId) : ICommand<SessionResponse>;
