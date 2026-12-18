using DmTool.Domain.Encounters;

namespace DmTool.Application.Encounters;

public delegate IEnumerable<object?> EncounterPart(Encounter encounter);
