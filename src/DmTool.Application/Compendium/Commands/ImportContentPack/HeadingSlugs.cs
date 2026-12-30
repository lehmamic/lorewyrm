using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;
using Markdig;
using Markdig.Extensions.Footnotes;
using Markdig.Syntax;
using Markdig.Syntax.Inlines;

namespace DmTool.Application.Compendium.Commands.ImportContentPack;

// The slugs of @lorewyrm/markdown-headings, proven by plugin-api/fixtures/heading-slug-cases.json.
internal static partial class HeadingSlugs
{
    private static readonly MarkdownPipeline Pipeline = new MarkdownPipelineBuilder().UseFootnotes().Build();

    public static IReadOnlyList<string> Of(string markdown)
    {
        var occurrences = new Dictionary<string, int>(StringComparer.Ordinal);
        var slugs = new List<string>();
        foreach (var heading in Markdown.Parse(markdown, Pipeline).Descendants<HeadingBlock>())
        {
            // Why: without tables Markdig reads a table followed by --- as a setext heading.
            if (heading.IsSetext && TableDelimiterRow().IsMatch(markdown.Substring(heading.Span.Start, heading.Span.Length)))
            {
                continue;
            }

            var text = new StringBuilder();
            Append(text, heading.Inline);
            slugs.Add(Unique(Slug(text.ToString()), occurrences));
        }

        return slugs;
    }

    private static void Append(StringBuilder text, Inline? inline)
    {
        switch (inline)
        {
            case LiteralInline literal:
                text.Append(literal.Content.AsSpan());
                break;
            case CodeInline code:
                text.Append(code.Content);
                break;
            case HtmlEntityInline entity:
                text.Append(entity.Transcoded.AsSpan());
                break;
            case AutolinkInline autolink:
                text.Append(autolink.Url);
                break;
            case LinkInline { IsImage: true }:
            case FootnoteLink:
                break;
            case ContainerInline container:
                foreach (var child in container)
                {
                    Append(text, child);
                }

                break;
        }
    }

    private static string Slug(string text)
    {
        var slug = new StringBuilder();
        foreach (var rune in text.ToLowerInvariant().EnumerateRunes())
        {
            if (rune.Value == ' ')
            {
                slug.Append('-');
            }
            else if (rune.Value == '-' || IsKept(Rune.GetUnicodeCategory(rune)))
            {
                slug.Append(rune.ToString());
            }
        }

        return slug.ToString();
    }

    private static bool IsKept(UnicodeCategory category) => category is
        UnicodeCategory.UppercaseLetter or UnicodeCategory.LowercaseLetter or UnicodeCategory.TitlecaseLetter
        or UnicodeCategory.ModifierLetter or UnicodeCategory.OtherLetter or UnicodeCategory.NonSpacingMark
        or UnicodeCategory.SpacingCombiningMark or UnicodeCategory.EnclosingMark or UnicodeCategory.DecimalDigitNumber
        or UnicodeCategory.LetterNumber or UnicodeCategory.ConnectorPunctuation;

    private static string Unique(string slug, Dictionary<string, int> occurrences)
    {
        var result = slug;
        while (occurrences.ContainsKey(result))
        {
            result = $"{slug}-{++occurrences[slug]}";
        }

        occurrences[result] = 0;
        return result;
    }

    [GeneratedRegex(@"^[ \t>]*(?=[^\n]*[|:])\|?[ \t]*:?-+:?[ \t]*(\|[ \t]*:?-+:?[ \t]*)*\|?[ \t]*\r?$", RegexOptions.Multiline)]
    private static partial Regex TableDelimiterRow();
}
