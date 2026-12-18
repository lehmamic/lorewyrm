using DmTool.Domain.Encounters;
using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Encounters.Commands.LinkEncounterToSession;

public sealed record LinkEncounterToSessionCommand(EncounterId EncounterId, SessionId? SessionId) : ICommand<EncounterResponse>;
