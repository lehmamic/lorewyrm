using DmTool.Application.Sessions.Logs;
using DmTool.Domain.Characters;
using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Sessions.Commands.UpdateSessionLog;

public sealed record UpdateSessionLogCommand(
    SessionLogId LogId, SessionLogKind? Kind, string? Text, string? Secret, CharacterId? CharacterId) : ICommand<SessionLogResponse>;
