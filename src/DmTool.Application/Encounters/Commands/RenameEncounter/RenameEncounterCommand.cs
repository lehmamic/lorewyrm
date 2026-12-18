using DmTool.Domain.Encounters;
using Mediator;

namespace DmTool.Application.Encounters.Commands.RenameEncounter;

public sealed record RenameEncounterCommand(EncounterId EncounterId, string Title) : ICommand<EncounterResponse>;
