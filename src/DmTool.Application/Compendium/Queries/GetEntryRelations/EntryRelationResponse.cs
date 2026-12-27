namespace DmTool.Application.Compendium.Queries.GetEntryRelations;

public sealed record EntryRelationResponse(
    string Id,
    string? Facet,
    string Label,
    IReadOnlyList<EntryRelationValueResponse> Values,
    int TotalCount,
    EntryRelationListResponse? List);
