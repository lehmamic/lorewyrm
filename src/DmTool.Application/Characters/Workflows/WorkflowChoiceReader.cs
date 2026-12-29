using System.Text.Json;

namespace DmTool.Application.Characters.Workflows;

// One choice of a step with what was chosen and what can be chosen, like the choice fields of the app
internal static class WorkflowChoiceReader
{
    public static async Task<WorkflowChoiceResponse> ReadAsync(
        CharacterWorkflowContext context,
        string key,
        JsonElement choice,
        JsonElement? state,
        OptionPaging? paging)
    {
        var selection = PluginTexts.Field(PluginTexts.Field(context.State(), "choices"), key);
        var type = PluginTexts.String(choice, "type")!;
        var isOptional = PluginTexts.Flag(choice, "optional");
        var response = new WorkflowChoiceResponse(
            key,
            PluginTexts.Of(choice, "label", context.Locale) ?? PluginTexts.String(choice, "id")!,
            PluginTexts.String(state, "description") ?? PluginTexts.Of(choice, "description", context.Locale),
            type,
            TakesOf(choice),
            isOptional,
            Missing: 0,
            Chosen: []);

        var filled = type switch
        {
            "pick" => await PickAsync(context, key, choice, state, selection, response, paging),
            "table" => await TableAsync(context, key, choice, state, selection, response, paging),
            "assign" => Assign(context, key, choice, state, selection, response),
            "roll" => Roll(context, key, choice, state, selection, response),
            "budget" => Budget(context, key, choice, state, selection, response),
            _ => response,
        };

        return isOptional ? filled with { Missing = 0 } : filled;
    }

    // The fields of a change that fill this choice
    public static IReadOnlyList<string> TakesOf(JsonElement choice) =>
        PluginTexts.String(choice, "type") switch
        {
            "pick" => [PluginTexts.Field(choice, "options") is null ? "entries" : "options"],
            "table" => PluginTexts.Flag(choice, "allowPick") ? ["rolls", "options"] : ["rolls"],
            "assign" => ["assign"],
            "roll" => PluginTexts.String(choice, "arrange") == "free" ? ["rolls", "assign"] : ["rolls"],
            "budget" => ["spend"],
            _ => [],
        };

    public static (int Min, int Max) CountOf(JsonElement choice)
    {
        var count = choice.GetProperty("count");
        return count.ValueKind == JsonValueKind.Number
            ? (count.GetInt32(), count.GetInt32())
            : (count.GetProperty("min").GetInt32(), count.GetProperty("max").GetInt32());
    }

    public static async Task<IReadOnlyList<OptionCandidate>> PickCandidatesAsync(
        CharacterWorkflowContext context,
        string key,
        JsonElement choice,
        JsonElement? state,
        IReadOnlyList<string> picked)
    {
        var (_, max) = CountOf(choice);
        var isSingle = max == 1;
        var options = new OptionContext(
            state,
            picked,
            context.KeptPicks(key),
            isSingle ? picked : null,
            await FixedOwned.OfAsync(context, choice),
            id => isSingle && !context.IsAddition(id));

        if (PluginTexts.Field(choice, "options") is not null)
        {
            var fixedOptions = new List<OptionCandidate>();
            foreach (var option in PluginTexts.Items(choice, "options"))
            {
                fixedOptions.Add(await OfOptionAsync(context, option, picked.Contains(IdOf(option)), OptionStatus.Of(IdOf(option), options)));
            }

            return fixedOptions;
        }

        var offered = await context.OfferedAsync(PluginTexts.Field(choice, "from") ?? JsonDocument.Parse("{}").RootElement);
        var candidates = offered
            .Select(entry => OptionPages.OfEntry(
                context, entry, picked.Contains(IdOf(entry)), OptionStatus.Of(IdOf(entry), options)))
            .ToList();
        foreach (var id in picked.Where(id => candidates.All(candidate => candidate.Id != id)))
        {
            var name = await context.NameOfAsync(id);
            candidates.Add(new OptionCandidate(id, name, [], true, OptionStatus.Of(id, options), await context.FindAsync(id)));
        }

        return candidates;
    }

    private static async Task<WorkflowChoiceResponse> PickAsync(
        CharacterWorkflowContext context,
        string key,
        JsonElement choice,
        JsonElement? state,
        JsonElement? selection,
        WorkflowChoiceResponse response,
        OptionPaging? paging)
    {
        var picked = PluginTexts.Strings(selection, TakesOf(choice)[0]);
        var (min, max) = CountOf(choice);
        var candidates = await PickCandidatesAsync(context, key, choice, state, picked);

        return response with
        {
            Min = min,
            Max = max,
            Missing = Math.Max(0, min - picked.Count),
            Chosen = Named(picked, candidates),
            Options = paging is null ? null : await OptionPages.CreateAsync(context, candidates, paging),
        };
    }

    private static async Task<WorkflowChoiceResponse> TableAsync(
        CharacterWorkflowContext context,
        string key,
        JsonElement choice,
        JsonElement? state,
        JsonElement? selection,
        WorkflowChoiceResponse response,
        OptionPaging? paging)
    {
        var picked = PluginTexts.Strings(selection, "options");
        var options = new OptionContext(state, picked, context.KeptPicks(key), picked);
        var candidates = new List<OptionCandidate>();
        foreach (var row in choice.GetProperty("rows").EnumerateArray()
                     .DistinctBy(row => IdOf(row.GetProperty("result"))))
        {
            var result = row.GetProperty("result");
            var candidate = await OfOptionAsync(
                context, result, picked.Contains(IdOf(result)), OptionStatus.Of(IdOf(result), options));
            candidates.Add(candidate with { Roll = Conditions(row) });
        }

        return response with
        {
            Missing = picked.Count == 0 ? 1 : 0,
            Chosen = Named(picked, candidates),
            Dice = PluginTexts.Strings(choice, "dice"),
            AllowPick = PluginTexts.Flag(choice, "allowPick"),
            Rolls = RollsOf(selection),
            Options = paging is null ? null : await OptionPages.CreateAsync(context, candidates, paging),
        };
    }

    private static WorkflowChoiceResponse Assign(
        CharacterWorkflowContext context,
        string key,
        JsonElement choice,
        JsonElement? state,
        JsonElement? selection,
        WorkflowChoiceResponse response)
    {
        var assigned = PluginTexts.Numbers(selection, "assign");
        int[][] patterns =
        [
            .. choice.GetProperty("patterns").EnumerateArray()
                .Select(pattern => pattern.EnumerateArray().Select(number => number.GetInt32()).ToArray()),
        ];
        var pattern = patterns.FirstOrDefault(candidate => Fits(candidate, assigned.Values)) ?? patterns[0];

        return response with
        {
            Missing = Math.Max(0, pattern.Length - assigned.Count),
            Patterns = patterns,
            Targets = Targets(context, key, choice, state, assigned.Keys, assigned),
        };
    }

    private static WorkflowChoiceResponse Roll(
        CharacterWorkflowContext context,
        string key,
        JsonElement choice,
        JsonElement? state,
        JsonElement? selection,
        WorkflowChoiceResponse response)
    {
        var assigned = PluginTexts.Numbers(selection, "assign");
        var rolls = RollsOf(selection);
        var targets = Targets(context, key, choice, state, assigned.Keys, assigned);

        return response with
        {
            Missing = rolls is null ? targets.Count : targets.Count - assigned.Count,
            Dice = [choice.GetProperty("dice").GetString()!],
            Arrange = PluginTexts.String(choice, "arrange") ?? "in-order",
            Rolls = rolls,
            Targets = targets,
        };
    }

    private static WorkflowChoiceResponse Budget(
        CharacterWorkflowContext context,
        string key,
        JsonElement choice,
        JsonElement? state,
        JsonElement? selection,
        WorkflowChoiceResponse response)
    {
        var spend = PluginTexts.Numbers(selection, "spend");
        var values = PluginTexts.Numbers(context.State(), "values");
        var options = new OptionContext(state, spend.Keys, context.KeptPicks(key), IgnoresOwned: true);
        var budget = choice.GetProperty("budget").GetInt32();
        var remaining = budget - spend.Values.Sum();
        List<WorkflowTargetResponse> targets =
        [
            .. choice.GetProperty("items").EnumerateArray().Select(BudgetItem.Read).Select(item =>
            {
                var view = OptionStatus.Of(item.Target, options);
                return new WorkflowTargetResponse(
                    item.Target,
                    context.ValueLabel(item.Target),
                    view.IsAvailable,
                    view.Reason,
                    Value: Math.Max(item.Min, values.GetValueOrDefault(item.Target, item.Min)),
                    Spent: spend.GetValueOrDefault(item.Target),
                    Min: item.Min,
                    Costs: item.Costs);
            }),
        ];

        return response with
        {
            Missing = PluginTexts.Flag(choice, "mustSpendAll") ? Math.Max(0, remaining) : 0,
            Budget = budget,
            Remaining = remaining,
            Targets = targets,
        };
    }

    private static List<WorkflowTargetResponse> Targets(
        CharacterWorkflowContext context,
        string key,
        JsonElement choice,
        JsonElement? state,
        IReadOnlyCollection<string> picked,
        IReadOnlyDictionary<string, int> assigned)
    {
        var options = new OptionContext(state, picked, context.KeptPicks(key), IgnoresOwned: true);
        return
        [
            .. PluginTexts.Strings(choice, "targets").Select(target =>
            {
                var view = OptionStatus.Of(target, options);
                return new WorkflowTargetResponse(
                    target,
                    context.ValueLabel(target),
                    view.IsAvailable,
                    view.Reason,
                    Assigned: assigned.TryGetValue(target, out var number) ? number : null);
            }),
        ];
    }

    public static bool Fits(IReadOnlyCollection<int> pattern, IEnumerable<int> used)
    {
        var left = pattern.ToList();
        return used.All(left.Remove);
    }

    public static async Task<OptionCandidate> OfOptionAsync(
        CharacterWorkflowContext context, JsonElement option, bool isChosen, OptionView view)
    {
        var id = IdOf(option);
        var entry = id.Contains(':', StringComparison.Ordinal) ? await context.FindAsync(id) : null;
        var label = PluginTexts.Of(option, "label", context.Locale)
                    ?? (entry is { } found ? PluginTexts.Of(found, "name", context.Locale) : null)
                    ?? id;
        return new OptionCandidate(id, label, PluginTexts.All(option, "label"), isChosen, view, entry, option);
    }

    private static IReadOnlyList<WorkflowNamedResponse> Named(
        IEnumerable<string> ids, IReadOnlyList<OptionCandidate> candidates) =>
    [
        .. ids.Select(id => new WorkflowNamedResponse(
            id, candidates.FirstOrDefault(candidate => candidate.Id == id)?.Name ?? id)),
    ];

    private static IReadOnlyList<int>? RollsOf(JsonElement? selection) =>
        PluginTexts.Field(selection, "rolls") is { } rolls
            ? [.. rolls.EnumerateArray().Select(roll => roll.GetInt32())]
            : null;

    private static string Conditions(JsonElement row) =>
        string.Join(", ", row.GetProperty("when").EnumerateArray().Select(condition =>
            condition.ValueKind == JsonValueKind.Number
                ? condition.GetInt32().ToString(System.Globalization.CultureInfo.InvariantCulture)
                : $"{condition.GetProperty("min").GetInt32()}-{condition.GetProperty("max").GetInt32()}"));

    private static string IdOf(JsonElement element) => element.GetProperty("id").GetString()!;
}
