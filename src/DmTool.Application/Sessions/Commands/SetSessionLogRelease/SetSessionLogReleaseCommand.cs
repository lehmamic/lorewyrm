using DmTool.Application.Sessions.Logs;
using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Sessions.Commands.SetSessionLogRelease;

public sealed record SetSessionLogReleaseCommand(SessionLogId LogId, bool IsReleased) : ICommand<SessionLogResponse>;
