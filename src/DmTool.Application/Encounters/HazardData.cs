using DmTool.Domain.Encounters;

namespace DmTool.Application.Encounters;

public sealed record HazardData(
    HazardId? Id, string Name, string EntryId, int Quantity, string? Note, int? Initiative, int? Level);
