using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Sessions.Commands.ChangeSessionPath;

public sealed record ChangeSessionPathCommand(SessionId SessionId, IReadOnlyList<PathStepData> Steps) : ICommand<SessionResponse>;
