using System.Text.RegularExpressions;

namespace DmTool.Domain.Compendium;

public static partial class EntryReferenceSyntax
{
    private const char ChoiceSeparator = '#';

    public static string IdOf(string value)
    {
        var separator = value.IndexOf(ChoiceSeparator, StringComparison.Ordinal);
        return separator < 0 ? value : value[..separator];
    }

    public static IEnumerable<string> LinkedIds(string markdown) =>
        EntryLinkTarget().Matches(markdown).Select(match => match.Groups["id"].Value);

    internal static string RewriteLinks(string markdown, Func<string, string?> targetOf) =>
        EntryLinkTarget().Replace(
            markdown,
            match => targetOf(match.Groups["id"].Value) is { } target ? $"entry:{target}" : match.Value);

    [GeneratedRegex(@"(?<=\]\(\s*<?|\]:[ \t]*<?|<)entry:(?<id>[^)\s>]+)")]
    private static partial Regex EntryLinkTarget();
}
