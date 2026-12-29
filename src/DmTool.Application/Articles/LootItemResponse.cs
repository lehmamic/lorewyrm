namespace DmTool.Application.Articles;

public sealed record LootItemResponse(string? EntryId, string? Text, int? Carriers = null, int Count = 1);
