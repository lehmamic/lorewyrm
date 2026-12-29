using System.Globalization;
using DmTool.Application.Exceptions;
using DmTool.Application.Links;

namespace DmTool.Server.Mcp;

internal static class ContentSearch
{
    public const int MaxLimit = 100;

    private const int NoMatch = 3;
    private const CompareOptions Folding = CompareOptions.IgnoreCase | CompareOptions.IgnoreNonSpace;

    private static readonly CompareInfo Comparer = CultureInfo.InvariantCulture.CompareInfo;

    public static ContentSearchPage Find(
        IEnumerable<LinkTargetResponse> targets, string query, LinkTargetKind? kind, int offset, int limit)
    {
        var text = query.Trim();
        if (text.Length == 0)
        {
            throw new InvalidInputException("Enter a text to search for.");
        }

        LinkTargetResponse[] matches =
        [
            .. targets
                .Where(target => kind is null || target.Kind == kind)
                .Select(target => (
                    Target: target,
                    Rank: target.Aliases.Append(target.Name).Concat(target.SearchTexts).Min(name => Rank(name, text))))
                .Where(match => match.Rank < NoMatch)
                .OrderBy(match => match.Rank)
                .ThenBy(match => match.Target.Name, StringComparer.InvariantCultureIgnoreCase)
                .ThenBy(match => match.Target.Id)
                .Select(match => match.Target),
        ];
        var start = Math.Max(offset, 0);

        return new ContentSearchPage(
            [.. matches.Skip(start).Take(Math.Clamp(limit, 1, MaxLimit))], start, matches.Length);
    }

    private static int Rank(string name, string text) =>
        Comparer.Compare(name, text, Folding) == 0 ? 0
        : Comparer.IsPrefix(name, text, Folding) ? 1
        : Comparer.IndexOf(name, text, Folding) >= 0 ? 2
        : NoMatch;
}
