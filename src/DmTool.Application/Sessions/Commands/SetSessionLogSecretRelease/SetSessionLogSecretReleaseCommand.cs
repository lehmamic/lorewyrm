using DmTool.Application.Sessions.Logs;
using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Sessions.Commands.SetSessionLogSecretRelease;

public sealed record SetSessionLogSecretReleaseCommand(SessionLogId LogId, bool IsReleased) : ICommand<SessionLogResponse>;
