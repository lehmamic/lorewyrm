namespace DmTool.Application.Compendium.Queries.ListSourceCredits;

public sealed record SourceCreditResponse(SourceCreditKey Key, string Name, string License, string? Attribution);
