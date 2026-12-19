using DmTool.Application.Sessions.Logs;
using DmTool.Domain.Characters;
using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Sessions.Commands.AddSessionLog;

public sealed record AddSessionLogCommand(
    SessionId SessionId, SessionLogKind Kind, string? Text, string? Secret, CharacterId? CharacterId) : ICommand<SessionLogResponse>;
