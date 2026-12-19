using DmTool.Application.Sessions.Logs;
using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Sessions.Commands.RestoreSessionLog;

public sealed record RestoreSessionLogCommand(SessionLogId LogId) : ICommand<SessionLogResponse>;
