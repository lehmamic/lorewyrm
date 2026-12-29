namespace DmTool.Domain.Compendium;

public sealed record UsedEntry(ContentPackId PackId, ContentPackId? CompletedBy = null);
