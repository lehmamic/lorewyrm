namespace DmTool.Domain.Compendium;

public sealed record ReplacementClaim(CompendiumEntryId By, CompendiumEntryId Replaces, bool IsActive, bool IsChosen = false);
