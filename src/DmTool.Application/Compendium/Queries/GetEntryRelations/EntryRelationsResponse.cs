namespace DmTool.Application.Compendium.Queries.GetEntryRelations;

public sealed record EntryRelationsResponse(string EntryId, IReadOnlyList<EntryRelationResponse> Relations);
