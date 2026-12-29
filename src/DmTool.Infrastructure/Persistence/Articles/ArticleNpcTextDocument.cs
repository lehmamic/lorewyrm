using DmTool.Domain.Articles;

namespace DmTool.Infrastructure.Persistence.Articles;

internal sealed record ArticleNpcTextDocument(
    string? Appearance = null,
    string? Background = null,
    string? Motivation = null,
    string? Relationships = null,
    string? Rumours = null,
    string? Secret = null)
{
    public static ArticleNpcTextDocument? From(NpcTexts npc) =>
        npc == NpcTexts.Empty
            ? null
            : new(
                npc.Appearance,
                npc.Background,
                npc.Motivation?.Value,
                npc.Relationships?.Value,
                npc.Rumours?.Value,
                npc.Secret?.Value);

    public NpcTexts ToNpcTexts() => new(Appearance, Background, Motivation, Relationships, Rumours, Secret);
}
