namespace DmTool.Application.Articles;

public sealed record ArticleTextResponse(
    string Language,
    string Name,
    IReadOnlyList<string> Aliases,
    string? Summary,
    string? Role,
    string? Content,
    ArticleNpcTextsResponse? Npc);
