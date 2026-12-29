using System.Text.RegularExpressions;
using DmTool.Domain.Articles;

namespace DmTool.Application.Articles;

internal sealed partial class NpcMentions
{
    private const int MinimumNameLength = 4;

    private static readonly TimeSpan Timeout = TimeSpan.FromSeconds(1);

    private readonly string _linkId;
    private readonly Regex? _names;

    public NpcMentions(Article npc, string linkId)
    {
        _linkId = linkId;
        var names = npc.Texts.SelectMany(text => text.Aliases.Prepend(text.Name))
            .Where(name => name.Length >= MinimumNameLength)
            .Distinct(StringComparer.Ordinal)
            .Select(Regex.Escape)
            .ToList();
        _names = names.Count == 0
            ? null
            : new Regex(
                $@"(?<![\p{{L}}\p{{N}}])(?:{string.Join('|', names)})(?:s|es|e|en|n)?(?![\p{{L}}\p{{N}}])",
                RegexOptions.CultureInvariant,
                Timeout);
    }

    public bool IsIn(Article article) =>
        article.Texts.Any(text => IsIn(text.Name) || IsIn(text.Summary) || IsIn(text.Content));

    private bool IsIn(string? text) =>
        text is not null
        && (Links().Matches(text).Any(link => Uri.UnescapeDataString(link.Groups["id"].Value) == _linkId)
            || _names?.IsMatch(MarkdownLinks().Replace(text, " ")) == true);

    [GeneratedRegex(
        @"\]\((?:ref:article:|/campaigns/[^/\s)]+/(?:articles|plan|npcs)/)(?<id>[^/?#\s)]+)",
        RegexOptions.ExplicitCapture,
        matchTimeoutMilliseconds: 1000)]
    private static partial Regex Links();

    [GeneratedRegex(@"\[(?:\\.|[^\]\\])*\]\([^)]*\)", RegexOptions.ExplicitCapture, matchTimeoutMilliseconds: 1000)]
    private static partial Regex MarkdownLinks();
}
