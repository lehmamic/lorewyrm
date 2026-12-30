using DmTool.Domain.Articles;

namespace DmTool.Application.Articles;

internal static class ArticleTexts
{
    // What the search finds beside the shown text. Without the role, which may name a hidden title.
    public static IReadOnlyList<string> SearchTextsBeside(this Article article, ArticleText shown, bool withSummaries) =>
    [
        .. article.Texts
            .Where(text => text.Language != shown.Language)
            .SelectMany(text => text.Aliases.Prepend(text.Name)
                .Concat(withSummaries && text.Summary is { } summary ? [summary] : []))
            .Distinct(StringComparer.Ordinal),
    ];

    public static IReadOnlyList<string> LanguageCodes(this Article article) =>
        [.. article.Texts.Select(text => text.Language.Value).Order(StringComparer.Ordinal)];

    public static string? VisibleRole(
        this ArticleText text, IReadOnlyDictionary<ArticleId, Article> visibleTargets, bool seesOnlyPublished) =>
        !seesOnlyPublished || text.RoleSource is not { } source || visibleTargets.ContainsKey(source) ? text.Role : null;
}
