using System.Text.Json.Nodes;

namespace DmTool.Application.Characters;

// Removing one of several picks moves the answers of the later ones, taking that back moves them again
internal static class MovedAnswers
{
    // Only a pick that went or came elsewhere explains a move, else any earlier answer could be exchanged
    public static bool Explains(
        string key,
        JsonObject former,
        JsonObject current,
        IEnumerable<(string Key, JsonNode? Selection, JsonNode? Before)> applied)
    {
        var family = PickKeys.Split(key).Base;
        var keys = former.Select(choice => choice.Key)
            .Union(current.Select(choice => choice.Key), StringComparer.Ordinal)
            .Where(one => PickKeys.Split(one).Base == family)
            .OrderBy(one => PickKeys.Split(one).Pick)
            .ToList();
        if (keys.All(one => PickKeys.Split(one).Pick == 1))
        {
            return false;
        }

        var changes = applied.Where(change => PickKeys.Split(change.Key).Base != family)
            .Select(change => (Before: PicksOf(change.Before), After: PicksOf(change.Selection)))
            .ToList();
        var gone = changes.Sum(change => MoreRepeats(change.Before, change.After));
        var come = changes.Sum(change => MoreRepeats(change.After, change.Before));
        var before = AnswersOf(former, keys);
        var after = AnswersOf(current, keys);
        return (gone > 0 && StandInOrder(after, before))
               || (come > 0 && StandInOrder(before, after) && after.Count - before.Count <= come);
    }

    private static int MoreRepeats(IReadOnlyList<string> picks, IReadOnlyList<string> others) =>
        picks.GroupBy(id => id, StringComparer.Ordinal)
            .Where(picked => picked.Count() > 1)
            .Sum(picked => Math.Max(0, picked.Count() - others.Count(id => id == picked.Key)));

    private static bool StandInOrder(IReadOnlyList<JsonNode> answers, IReadOnlyList<JsonNode> all)
    {
        var next = 0;
        foreach (var answer in all)
        {
            if (next < answers.Count && JsonNode.DeepEquals(answers[next], answer))
            {
                next++;
            }
        }

        return next == answers.Count;
    }

    private static List<string> PicksOf(JsonNode? selection) =>
        [.. ((selection?["options"] ?? selection?["entries"]) as JsonArray ?? []).Select(id => id!.GetValue<string>())];

    private static List<JsonNode> AnswersOf(JsonObject choices, IEnumerable<string> keys) =>
        [.. keys.Select(key => choices[key]).OfType<JsonNode>()];
}
