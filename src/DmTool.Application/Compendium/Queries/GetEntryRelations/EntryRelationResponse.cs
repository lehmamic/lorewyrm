namespace DmTool.Application.Compendium.Queries.GetEntryRelations;

public sealed record EntryRelationResponse(
    string Key,
    string? Facet,
    string Label,
    IReadOnlyList<EntryRelationValueResponse> Values,
    int TotalCount,
    EntryRelationListResponse? List);
