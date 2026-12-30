namespace DmTool.Application.Encounters;

public sealed record HazardResponse(
    Guid Id, string Name, string EntryId, int Quantity, string? Note, int? Initiative, int? Level);
