namespace DmTool.Application.Compendium.Commands.ImportContentPack;

public sealed record RuleConflictResponse(
    string EntryId,
    string Name,
    string ShownSource,
    string ShownUrl,
    string ReplacedSource,
    string ReplacedUrl);
