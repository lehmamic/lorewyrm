using System.Text.Json;

namespace DmTool.Application.Characters.Workflows;

internal static class NestedChoices
{
    // Answers of picks that are gone, to choices that the plugin names in the state of the option
    public static IEnumerable<string> MadeByPluginFor(
        string key, JsonElement? state, IReadOnlyList<string> kept, JsonElement? choices)
    {
        if (PluginTexts.Field(state, "options") is not { } options || choices is not { } made)
        {
            return [];
        }

        var around = PickKeys.Split(key).Pick;
        return options.EnumerateObject().SelectMany(option =>
        {
            var bases = PluginTexts.Strings(option.Value, "choices");
            var numbers = Enumerable.Range(1, kept.Count(id => id == option.Name))
                .Select(number => PickKeys.Within(around, number))
                .ToHashSet();
            return made.EnumerateObject().Select(answer => answer.Name).Where(name =>
                PickKeys.Split(name) is var (basis, pick) && bases.Contains(basis) && !numbers.Contains(pick));
        });
    }

    // Of an option picked less often the own choices of its last picks go
    public static IReadOnlyList<string> Dropped(
        string key,
        IReadOnlyList<JsonElement> options,
        IReadOnlyList<string> before,
        IReadOnlyList<string> kept,
        JsonElement? choices)
    {
        var (basis, around) = PickKeys.Split(key);
        var owner = basis[..Math.Max(basis.LastIndexOf('#'), 0)];

        IEnumerable<string> Under(IEnumerable<JsonElement> picked, int outer, Func<string, int> times) =>
            picked.SelectMany(option => Enumerable.Range(1, times(IdOf(option)))
                .SelectMany(number => Choices(option).SelectMany(choice =>
                {
                    var within = PickKeys.Within(outer, number);
                    var nested = PickKeys.Key(owner, IdOf(choice), within);
                    var made = PluginTexts.Strings(PluginTexts.Field(choices, nested), "options");
                    return Under(
                            PluginTexts.Items(choice, "options"),
                            within,
                            id => Math.Max(1, made.Count(one => one == id)))
                        .Prepend(nested);
                })));

        var remaining = Under(options, around, id => kept.Count(one => one == id)).ToHashSet(StringComparer.Ordinal);
        return
        [
            .. Under(options, around, id => Math.Max(1, Math.Max(before.Count(one => one == id), kept.Count(one => one == id))))
                .Where(nested => !remaining.Contains(nested))
                .Distinct(StringComparer.Ordinal),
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

    private static string IdOf(JsonElement element) => element.GetProperty("id").GetString()!;
}
