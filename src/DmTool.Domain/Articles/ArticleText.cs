using DmTool.Domain.Compendium;

namespace DmTool.Domain.Articles;

public sealed record ArticleText(
    ContentLanguage Language,
    string Name,
    IReadOnlyList<string> Aliases,
    string? Summary,
    string? Role,
    ArticleId? RoleSource,
    string? Content,
    NpcTexts Npc)
{
    internal static ArticleText New(ContentLanguage language, string? name, string? summary, string? content) =>
        new ArticleText(language, string.Empty, [], null, null, null, null, NpcTexts.Empty).Write(name, summary, content);

    internal ArticleText Write(string? name, string? summary, string? content) =>
        this with
        {
            Name = Text.Required(name, Article.NameMaxLength, "name of an article"),
            Summary = Text.Optional(summary, Article.SummaryMaxLength, "short description of an article"),
            Content = Text.Optional(content, Article.ContentMaxLength, "content of an article"),
        };

    internal ArticleText WithAliases(IEnumerable<string?> aliases) =>
        this with { Aliases = Domain.Aliases.Normalize(aliases, Article.NameMaxLength, "alias of an article") };

    internal ArticleText WithRole(string? role, ArticleId? source) =>
        this with { Role = Text.Optional(role, Article.RoleMaxLength, "role of a person"), RoleSource = source };

    internal ArticleText WithEntryReferences(EntryReferenceMap map)
    {
        // The migrated language keeps the paths that older backups name, every other one needs its own.
        var suffix = Language == ContentLanguage.Migrated ? string.Empty : $"@{Language.Value}";

        return this with
        {
            Summary = map.Markdown("summary" + suffix, Summary, Article.SummaryMaxLength),
            Content = map.Markdown("content" + suffix, Content, Article.ContentMaxLength),
            Role = map.Markdown("role" + suffix, Role, Article.RoleMaxLength),
            Npc = Npc.WithEntryReferences(map, suffix),
        };
    }
}
