using DmTool.Domain.Articles;

namespace DmTool.Infrastructure.Persistence.Articles;

internal sealed record ArticleTextDocument(
    string Language,
    string Name,
    IReadOnlyList<string>? Aliases = null,
    string? Summary = null,
    string? Role = null,
    ArticleId? RoleSource = null,
    string? Content = null,
    ArticleNpcTextDocument? Npc = null)
{
    public static ArticleTextDocument From(ArticleText text) =>
        new(
            text.Language.Value,
            text.Name,
            text.Aliases,
            text.Summary,
            text.Role,
            text.RoleSource,
            text.Content,
            ArticleNpcTextDocument.From(text.Npc));

    public ArticleText ToText() =>
        new(
            ContentLanguage.Of(Language),
            Name,
            Aliases ?? [],
            Summary,
            Role,
            RoleSource,
            Content,
            Npc?.ToNpcTexts() ?? NpcTexts.Empty);
}
