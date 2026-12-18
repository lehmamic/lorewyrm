using DmTool.Domain.Encounters;
using Mediator;

namespace DmTool.Application.Encounters.Commands.DeleteEncounter;

public sealed record DeleteEncounterCommand(EncounterId EncounterId) : ICommand<EncounterId>;
