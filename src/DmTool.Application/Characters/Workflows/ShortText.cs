using System.Text.Json;
using System.Text.RegularExpressions;

namespace DmTool.Application.Characters.Workflows;

// Twin of shortTextOf of the app: the summary, else the start of the description as plain text
internal static partial class ShortText
{
    private const int MaximumLength = 240;
    private const int MaximumSubtitleLength = 160;

    public static string? Of(JsonElement owner, string locale)
    {
        if (PluginTexts.Of(owner, "summary", locale) is { Length: > 0 } summary)
        {
            return summary;
        }

        var excerpt = Excerpt(BodyOf(PluginTexts.Of(owner, "description", locale) ?? string.Empty));
        return excerpt.Length > 0 ? excerpt : null;
    }

    public static string Excerpt(string markdown)
    {
        var text = Plain(markdown);
        if (text.Length <= MaximumLength)
        {
            return text;
        }

        var cut = text[..MaximumLength];
        var end = cut[..Math.Max(cut.LastIndexOf(' '), 1)];
        return (end.Length > 0 && ".,;:".Contains(end[^1], StringComparison.Ordinal) ? end[..^1] : end) + "\u2026";
    }

    private static string Plain(string markdown)
    {
        var text = Fences().Replace(markdown, " ");
        text = Tags().Replace(text, " ");
        text = Images().Replace(text, " ");
        text = Links().Replace(text, "$1");
        text = LineStarts().Replace(text, string.Empty);
        text = Rules().Replace(text, " ");
        text = Marks().Replace(text, " ");
        text = Escapes().Replace(text, "$1");
        text = Spaces().Replace(text, " ");
        return Punctuation().Replace(text, "$1").Trim();
    }

    // The facts at the start and their tables say nothing about what the entry does
    private static string BodyOf(string description)
    {
        var blocks = Paragraphs().Split(description).Select(block => block.Trim()).Where(block => block.Length > 0).ToList();
        var index = blocks.Count > 1 && IsSubtitle(blocks[0]) && IsFacts(blocks[1]) ? 1 : 0;
        var hasFacts = false;
        for (; index < blocks.Count; index++)
        {
            if (IsFacts(blocks[index]))
            {
                hasFacts |= Fact().IsMatch(blocks[index]);
            }
            else if (!(hasFacts && blocks[index].Split('\n').All(line => line.Trim().StartsWith('|'))))
            {
                break;
            }
        }

        return hasFacts ? string.Join("\n\n", blocks.Skip(index)) : description;
    }

    private static bool IsFacts(string block) =>
        block.Split('\n').All(line => Fact().Replace(line.Trim(), string.Empty).Length == 0);

    private static bool IsSubtitle(string block) =>
        !block.Contains('\n') && block.Length <= MaximumSubtitleLength && !Heading().IsMatch(block);

    [GeneratedRegex(@"\n[ \t]*\n")]
    private static partial Regex Paragraphs();

    [GeneratedRegex(@"\*\*([^*\n]{1,40}?):?\*\*[ \t]*([^*\s][^*\n]*)")]
    private static partial Regex Fact();

    [GeneratedRegex(@"^(#|\*\*|[-|>])")]
    private static partial Regex Heading();

    [GeneratedRegex(@"^(```|~~~)[\s\S]*?^\1.*$", RegexOptions.Multiline)]
    private static partial Regex Fences();

    [GeneratedRegex(@"<[^>\n]+>")]
    private static partial Regex Tags();

    [GeneratedRegex(@"!\[[^\]]*\]\([^)]*\)")]
    private static partial Regex Images();

    [GeneratedRegex(@"\[([^\]]*)\](?:\([^)]*\)|\[[^\]]*\])")]
    private static partial Regex Links();

    [GeneratedRegex(@"^[ \t]*(?:#{1,6}|>|[-*+]|\d+[.)])[ \t]+", RegexOptions.Multiline)]
    private static partial Regex LineStarts();

    [GeneratedRegex(@"^[ \t]*[|:\- ]+$", RegexOptions.Multiline)]
    private static partial Regex Rules();

    [GeneratedRegex(@"[|`]|\*+|~~|(?<![\p{L}\p{N}])_+|_+(?![\p{L}\p{N}])")]
    private static partial Regex Marks();

    [GeneratedRegex(@"\\([^\p{L}\p{N}\s])")]
    private static partial Regex Escapes();

    [GeneratedRegex(@"\s+")]
    private static partial Regex Spaces();

    [GeneratedRegex(@" ([.,;:!?)])")]
    private static partial Regex Punctuation();
}
