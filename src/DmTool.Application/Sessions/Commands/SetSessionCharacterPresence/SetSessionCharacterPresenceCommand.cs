using DmTool.Domain.Characters;
using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Sessions.Commands.SetSessionCharacterPresence;

public sealed record SetSessionCharacterPresenceCommand(SessionId SessionId, CharacterId CharacterId, bool IsPresent)
    : ICommand<SessionResponse>;
