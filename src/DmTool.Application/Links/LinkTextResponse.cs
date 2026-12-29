namespace DmTool.Application.Links;

public sealed record LinkTextResponse(string Language, string Name, IReadOnlyList<string> Aliases);
