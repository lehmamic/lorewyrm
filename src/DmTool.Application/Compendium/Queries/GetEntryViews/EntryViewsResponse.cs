namespace DmTool.Application.Compendium.Queries.GetEntryViews;

public sealed record EntryViewsResponse(
    IReadOnlyList<EntryViewResponse> Views, string? Theme, IReadOnlyDictionary<string, string> TypeDefinitions);
