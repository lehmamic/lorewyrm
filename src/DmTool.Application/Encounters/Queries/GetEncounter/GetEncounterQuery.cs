using DmTool.Domain.Encounters;
using Mediator;

namespace DmTool.Application.Encounters.Queries.GetEncounter;

public sealed record GetEncounterQuery(EncounterId EncounterId) : IQuery<EncounterResponse>;
