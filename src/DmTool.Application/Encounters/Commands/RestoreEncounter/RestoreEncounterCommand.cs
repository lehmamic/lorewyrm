using DmTool.Domain.Encounters;
using Mediator;

namespace DmTool.Application.Encounters.Commands.RestoreEncounter;

public sealed record RestoreEncounterCommand(EncounterId EncounterId) : ICommand<EncounterResponse>;
