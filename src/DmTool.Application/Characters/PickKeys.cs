using System.Globalization;
using System.Text.RegularExpressions;

namespace DmTool.Application.Characters;

// Twin of choiceKey, splitPickKey and numberedPicks of the plugin API
internal static partial class PickKeys
{
    // The own choices of a further pick of the same option end with the number of that pick
    public static string Key(string entryId, string choiceId, int pick = 1) =>
        pick > 1 ? string.Create(CultureInfo.InvariantCulture, $"{entryId}#{choiceId}@{pick}") : $"{entryId}#{choiceId}";

    public static (string Base, int Pick) Split(string key) =>
        FurtherPick().Match(key) is { Success: true } match
            ? (match.Groups["base"].Value, int.Parse(match.Groups["pick"].Value, CultureInfo.InvariantCulture))
            : (key, 1);

    // Numbers equal ids in their order: the first is 1, the next one 2
    public static IEnumerable<(string Id, int Pick)> Numbered(IEnumerable<string> ids)
    {
        var seen = new Dictionary<string, int>(StringComparer.Ordinal);
        foreach (var id in ids)
        {
            yield return (id, seen[id] = seen.GetValueOrDefault(id) + 1);
        }
    }

    // What the first pick brings has the number of the pick around it
    public static int Within(int around, int pick) => pick == 1 ? around : pick;

    [GeneratedRegex(@"^(?<base>.+#[^@]+)@(?<pick>[0-9]{1,9})\z")]
    private static partial Regex FurtherPick();
}
