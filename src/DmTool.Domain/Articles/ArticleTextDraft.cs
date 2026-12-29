namespace DmTool.Domain.Articles;

// What somebody wrote for one language. Aliases, role and NPC texts that are null stay as they are.
public sealed record ArticleTextDraft(
    ContentLanguage Language,
    string Name,
    IReadOnlyList<string>? Aliases,
    string? Summary,
    string? Role,
    string? Content,
    NpcTexts? Npc);
