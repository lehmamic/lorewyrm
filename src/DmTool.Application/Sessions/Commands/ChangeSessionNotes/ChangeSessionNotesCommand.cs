using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Sessions.Commands.ChangeSessionNotes;

public sealed record ChangeSessionNotesCommand(SessionId SessionId, string Notes) : ICommand<SessionResponse>;
