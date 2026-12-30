using DmTool.Domain.Encounters;
using Mediator;

namespace DmTool.Application.Encounters.Commands.ChangeEncounterHazards;

public sealed record ChangeEncounterHazardsCommand(EncounterId EncounterId, IReadOnlyList<HazardData> Hazards)
    : ICommand<EncounterResponse>;
