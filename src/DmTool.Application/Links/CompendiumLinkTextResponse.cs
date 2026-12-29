namespace DmTool.Application.Links;

public sealed record CompendiumLinkTextResponse(
    string Language, string? Name, IReadOnlyList<string> WordForms, IReadOnlyList<string> ListForms);
