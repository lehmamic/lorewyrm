namespace DmTool.Application.Links;

public sealed record CompendiumLinkTargetResponse(
    string EntryId,
    string Type,
    string Name,
    IReadOnlyList<string> ReplacedIds,
    IReadOnlyList<string> WordForms,
    IReadOnlyList<string> ListForms,
    IReadOnlyList<CompendiumLinkTextResponse> Texts);
