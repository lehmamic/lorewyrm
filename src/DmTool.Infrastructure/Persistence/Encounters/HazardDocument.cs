using DmTool.Domain.Compendium;
using DmTool.Domain.Encounters;

namespace DmTool.Infrastructure.Persistence.Encounters;

internal sealed record HazardDocument(
    HazardId Id, string Name, string EntryId, int Quantity, string? Note, int? Initiative, int? Level)
{
    public static HazardDocument From(EncounterHazard hazard) =>
        new(
            hazard.Id,
            hazard.Name,
            hazard.EntryId.Value,
            hazard.Quantity,
            hazard.Note,
            hazard.Initiative,
            hazard.Level);

    public EncounterHazard ToHazard() =>
        new(Id, Name, CompendiumEntryId.From(EntryId), Quantity, Note, Initiative, Level);
}
