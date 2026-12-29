using System.Text.Json;

namespace DmTool.Application.Characters.Workflows;

// Twin of nested-choice-keys.ts and pick-action.ts of the app
internal static class NestedChoices
{
    public static IReadOnlyList<string> Dropped(string key, IReadOnlyList<JsonElement> options, IReadOnlyCollection<string> kept)
    {
        var owner = key[..Math.Max(key.LastIndexOf('#'), 0)];
        var remaining = IdsUnder(options.Where(option => kept.Contains(IdOf(option)))).ToHashSet(StringComparer.Ordinal);
        return
        [
            .. IdsUnder(options.Where(option => !kept.Contains(IdOf(option))))
                .Where(id => !remaining.Contains(id))
                .Select(id => $"{owner}#{id}"),
        ];
    }

    public static IReadOnlyList<string> BudgetTargets(IEnumerable<JsonElement> options) =>
    [
        .. options.SelectMany(Choices)
            .Where(choice => PluginTexts.String(choice, "type") == "budget")
            .SelectMany(choice => PluginTexts.Items(choice, "items"))
            .Select(item => PluginTexts.String(item, "target")!),
    ];

    private static IEnumerable<JsonElement> Choices(JsonElement option) =>
        PluginTexts.Items(option, "grants")
            .Where(grant => PluginTexts.String(grant, "type") == "choice")
            .Select(grant => grant.GetProperty("choice"));

    private static IEnumerable<string> IdsUnder(IEnumerable<JsonElement> options) =>
        options.SelectMany(Choices).SelectMany(choice => IdsUnder(PluginTexts.Items(choice, "options")).Prepend(IdOf(choice)));

    private static string IdOf(JsonElement element) => element.GetProperty("id").GetString()!;
}
