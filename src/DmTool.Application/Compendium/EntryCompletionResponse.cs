namespace DmTool.Application.Compendium;

public sealed record EntryCompletionResponse(string PackId, string Source, int? Page, IReadOnlyList<string> Parts);
