using DmTool.Domain.Articles;

namespace DmTool.Application.Articles;

public sealed record ArticleTextData(
    string Language,
    string Name,
    IReadOnlyList<string>? Aliases = null,
    string? Summary = null,
    string? Role = null,
    string? Content = null,
    ArticleNpcTextsData? Npc = null)
{
    internal ArticleTextDraft ToDraft() =>
        new(
            ContentLanguage.Of(Language),
            Name,
            Aliases,
            Summary,
            Role,
            Content,
            Npc is { } npc
                ? new NpcTexts(npc.Appearance, npc.Background, npc.Motivation, npc.Relationships, npc.Rumours, npc.Secret)
                : null);
}
