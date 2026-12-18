using System.Text.RegularExpressions;

namespace DmTool.Domain.Compendium;

public static partial class BookPlainText
{
    private const string Ellipsis = "…";

    public static string Of(string markdown)
    {
        var text = ImagePattern().Replace(markdown, " ");
        text = LinkPattern().Replace(text, "$1");
        text = TableRulePattern().Replace(text, " ");
        text = LineMarkPattern().Replace(text, string.Empty);
        text = InlineMarkPattern().Replace(text, " ");
        text = EmphasisPattern().Replace(text, string.Empty);
        return Collapse(text);
    }

    public static string Collapse(string text) => WhitespacePattern().Replace(text, " ").Trim();

    public static string Snippet(string plainText, string search, int radius = 80)
    {
        var hit = Math.Max(plainText.IndexOf(Collapse(search), StringComparison.OrdinalIgnoreCase), 0);
        var start = hit <= radius ? 0 : WordStart(plainText, hit - radius, hit);
        var end = Math.Min(plainText.Length, hit + search.Length + radius);
        if (end < plainText.Length && plainText.LastIndexOf(' ', end) is var space && space > hit + search.Length)
        {
            end = space;
        }

        return (start > 0 ? Ellipsis : string.Empty) + plainText[start..end] + (end < plainText.Length ? Ellipsis : string.Empty);
    }

    private static int WordStart(string text, int from, int hit)
    {
        var space = text.IndexOf(' ', from, hit - from);
        return space < 0 ? from : space + 1;
    }

    [GeneratedRegex(@"!\[[^\]]*\]\([^)]*\)")]
    private static partial Regex ImagePattern();

    [GeneratedRegex(@"\[([^\]]*)\]\([^)]*\)")]
    private static partial Regex LinkPattern();

    [GeneratedRegex(@"^[ \t]*(\|[ \t]*)?:?-{3,}:?[ \t]*(\|[ \t]*:?-{3,}:?[ \t]*)*(\|[ \t]*)?\r?$", RegexOptions.Multiline)]
    private static partial Regex TableRulePattern();

    [GeneratedRegex(@"^\s*(#{1,6}\s+|>\s?|[-*+]\s+)", RegexOptions.Multiline)]
    private static partial Regex LineMarkPattern();

    [GeneratedRegex(@"[|\\]")]
    private static partial Regex InlineMarkPattern();

    [GeneratedRegex(@"\*+|`+|~~|(?<!\w)_+|_+(?!\w)")]
    private static partial Regex EmphasisPattern();

    [GeneratedRegex(@"\s+")]
    private static partial Regex WhitespacePattern();
}
