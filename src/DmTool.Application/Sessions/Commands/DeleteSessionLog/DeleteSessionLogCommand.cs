using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Sessions.Commands.DeleteSessionLog;

public sealed record DeleteSessionLogCommand(SessionLogId LogId) : ICommand<SessionLogId>;
