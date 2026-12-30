using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Exceptions;

namespace DmTool.Application.Characters.Workflows;

internal static class ChoiceSelector
{
    public static Task<ChoiceSelection> SelectAsync(
        CharacterWorkflowContext context, string key, JsonElement choice, JsonElement? state, StepChoiceChange change)
    {
        var type = PluginTexts.String(choice, "type")!;
        var label = PluginTexts.Of(choice, "label", context.Locale) ?? key;
        return type switch
        {
            "pick" => PickAsync(context, key, label, choice, state, change),
            "table" => TableAsync(context, key, label, choice, state, change),
            "assign" => Task.FromResult(Assign(context, key, label, choice, state, change)),
            "roll" => Task.FromResult(Roll(context, key, label, choice, change)),
            "budget" => Task.FromResult(Budget(context, key, label, choice, state, change)),
            _ => throw new InvalidInputException($"The choice '{key}' has the unknown type '{type}'."),
        };
    }

    private static async Task<ChoiceSelection> PickAsync(
        CharacterWorkflowContext context,
        string key,
        string label,
        JsonElement choice,
        JsonElement? state,
        StepChoiceChange change)
    {
        var field = WorkflowChoiceReader.TakesOf(choice)[0];
        EnsureOnly(key, change, field);
        var ids = (field == "options" ? change.Options : change.Entries) ?? [];
        var (_, max) = WorkflowChoiceReader.CountOf(choice);
        if (ids.Count > max)
        {
            throw new InvalidInputException($"The choice '{key}' takes at most {max}, {ids.Count} were given.");
        }

        var before = PluginTexts.Strings(SelectionOf(context, key), field);
        var unmatched = before.ToList();
        var picked = new List<string>();
        var added = new List<string>();
        foreach (var id in ids)
        {
            (unmatched.Remove(id) ? picked : added).Add(id);
        }

        await context.EnsureNotClosedAsync([.. added.Distinct(StringComparer.Ordinal)]);
        var kept = context.KeptPicks(key);
        foreach (var id in added)
        {
            var candidates = await WorkflowChoiceReader.PickCandidatesAsync(context, key, choice, state, picked);
            var times = picked.Count(one => one == id);
            EnsureTakeable(key, id, candidates, isAgain: times > 0, wasKept: times < kept.Count(one => one == id));
            picked.Add(id);
        }

        var names = await WorkflowChoiceReader.PickCandidatesAsync(context, key, choice, state, [.. ids]);
        var summary = ids.Count == 0 ? $"{label}: cleared" : $"{label}: {Listed(ids.Select(id => NameIn(names, id)))}";
        var options = PluginTexts.Items(choice, "options").ToList();

        return new ChoiceSelection(
            ids.Count == 0 ? null : new JsonObject { [field] = Array(ids) },
            summary,
            Drops:
            [
                .. NestedChoices.Dropped(key, options, before, ids, ChoicesOf(context)),
                .. NestedChoices.MadeByPluginFor(key, state, ids, ChoicesOf(context)),
            ],
            Resets: NestedChoices.BudgetTargets(options.Where(option =>
            {
                var id = option.GetProperty("id").GetString()!;
                return ids.Contains(id) && !before.Contains(id);
            })));
    }

    private static async Task<ChoiceSelection> TableAsync(
        CharacterWorkflowContext context,
        string key,
        string label,
        JsonElement choice,
        JsonElement? state,
        StepChoiceChange change)
    {
        EnsureOnly(key, change, "options", "rolls");
        var picks = change.Options ?? [];
        var rolls = change.Rolls ?? [];
        var rows = choice.GetProperty("rows").EnumerateArray().ToList();
        var results = rows.Select(row => row.GetProperty("result"))
            .DistinctBy(result => result.GetProperty("id").GetString())
            .ToList();

        var before = PluginTexts.Strings(SelectionOf(context, key), "options");
        if (picks.Count == 0 && rolls.Count == 0)
        {
            return new ChoiceSelection(
                null, $"{label}: cleared", Drops: NestedChoices.Dropped(key, results, before, [], ChoicesOf(context)));
        }

        if (picks.Count > 0 && rolls.Count > 0)
        {
            throw new InvalidInputException($"Give either the rolls or one option of the choice '{key}', not both.");
        }

        var candidates = new List<OptionCandidate>();
        var view = new OptionContext(state, [], context.KeptPicks(key));
        foreach (var result in results)
        {
            var id = result.GetProperty("id").GetString()!;
            candidates.Add(await WorkflowChoiceReader.OfOptionAsync(context, result, false, OptionStatus.Of(id, view)));
        }

        string? picked;
        var note = string.Empty;
        if (rolls.Count == 0)
        {
            if (!PluginTexts.Flag(choice, "allowPick"))
            {
                throw new InvalidInputException($"The choice '{key}' is rolled, give its rolls.");
            }

            if (picks.Count > 1)
            {
                throw new InvalidInputException($"The choice '{key}' takes one option.");
            }

            picked = picks[0];
            await context.EnsureNotClosedAsync([picked]);
            EnsureTakeable(key, picked, candidates);
        }
        else
        {
            var dice = PluginTexts.Strings(choice, "dice").Select(Dice.Parse).ToList();
            EnsurePossible(key, dice, rolls);
            var row = rows.FirstOrDefault(candidate => candidate.GetProperty("when").EnumerateArray()
                .Select((condition, index) => Matches(condition, rolls[index]))
                .All(matches => matches));
            picked = row.ValueKind == JsonValueKind.Object ? row.GetProperty("result").GetProperty("id").GetString() : null;
            if (picked is null)
            {
                note = " (no row for these rolls, nothing chosen)";
            }
            else if (candidates.Single(candidate => candidate.Id == picked).View.Reason is { } reason)
            {
                note = $" ({NameIn(candidates, picked)} is not available, nothing chosen: {reason})";
                picked = null;
            }
        }

        var selection = new JsonObject { ["options"] = Array(picked is null ? [] : [picked]) };
        if (rolls.Count > 0)
        {
            selection["rolls"] = Array(rolls);
        }

        var name = picked is null ? "nothing" : NameIn(candidates, picked);
        return new ChoiceSelection(
            selection,
            $"{label}: {name}{note}",
            Drops: NestedChoices.Dropped(key, results, before, picked is null ? [] : [picked], ChoicesOf(context)),
            Resets: NestedChoices.BudgetTargets(results.Where(result => result.GetProperty("id").GetString() == picked)));
    }

    private static ChoiceSelection Assign(
        CharacterWorkflowContext context,
        string key,
        string label,
        JsonElement choice,
        JsonElement? state,
        StepChoiceChange change)
    {
        EnsureOnly(key, change, "assign");
        var assign = change.Assign ?? new Dictionary<string, int>();
        if (assign.Count == 0)
        {
            return new ChoiceSelection(null, $"{label}: cleared");
        }

        var targets = PluginTexts.Strings(choice, "targets");
        EnsureKnown(key, assign.Keys, targets);
        var patterns = choice.GetProperty("patterns").EnumerateArray()
            .Select(pattern => pattern.EnumerateArray().Select(number => number.GetInt32()).ToList())
            .ToList();
        if (!patterns.Any(pattern => WorkflowChoiceReader.Fits(pattern, assign.Values)))
        {
            throw new InvalidInputException(
                $"The numbers of the choice '{key}' must fit one pattern: "
                + $"{string.Join(" or ", patterns.Select(pattern => $"[{string.Join(", ", pattern)}]"))}.");
        }

        var before = PluginTexts.Numbers(SelectionOf(context, key), "assign");
        EnsureNewTargetsOpen(context, key, state, assign.Keys, before.Keys);

        return new ChoiceSelection(
            new JsonObject { ["assign"] = Object(assign) }, $"{label}: {Listed(context, assign)}");
    }

    private static ChoiceSelection Roll(
        CharacterWorkflowContext context, string key, string label, JsonElement choice, StepChoiceChange change)
    {
        EnsureOnly(key, change, "rolls", "assign");
        if (change.Rolls is not { Count: > 0 } && change.Assign is not { Count: > 0 })
        {
            return new ChoiceSelection(null, $"{label}: cleared");
        }

        var targets = PluginTexts.Strings(choice, "targets");
        var dice = Dice.Parse(choice.GetProperty("dice").GetString()!);
        var selection = SelectionOf(context, key);
        var rolls = change.Rolls is { Count: > 0 } given
            ? given.ToList()
            : PluginTexts.Items(selection, "rolls").Select(roll => roll.GetInt32()).ToList();
        if (rolls.Count == 0)
        {
            throw new InvalidInputException($"The choice '{key}' has no rolls yet, give them with the assignment.");
        }

        EnsurePossible(key, [.. Enumerable.Repeat(dice, targets.Count)], rolls);
        var isFree = PluginTexts.String(choice, "arrange") == "free";
        var assign = change.Assign ?? new Dictionary<string, int>();
        EnsureKnown(key, assign.Keys, targets);
        if (!isFree)
        {
            var inOrder = targets.Zip(rolls).ToDictionary(pair => pair.First, pair => pair.Second, StringComparer.Ordinal);
            if (assign.Any(part => inOrder[part.Key] != part.Value))
            {
                throw new InvalidInputException(
                    $"The rolls of the choice '{key}' are assigned in the order of its targets: {Listed(targets)}.");
            }

            assign = inOrder;
        }
        else if (!WorkflowChoiceReader.Fits(rolls, assign.Values))
        {
            throw new InvalidInputException(
                $"Only the rolled numbers can be assigned in the choice '{key}', each once: {string.Join(", ", rolls)}.");
        }

        return new ChoiceSelection(
            new JsonObject { ["rolls"] = Array(rolls), ["assign"] = Object(assign) },
            $"{label}: rolled {string.Join(", ", rolls)}" + (assign.Count > 0 ? $", {Listed(context, assign)}" : string.Empty),
            Values: assign.ToDictionary(part => part.Key, part => (int?)part.Value, StringComparer.Ordinal));
    }

    private static ChoiceSelection Budget(
        CharacterWorkflowContext context,
        string key,
        string label,
        JsonElement choice,
        JsonElement? state,
        StepChoiceChange change)
    {
        EnsureOnly(key, change, "spend");
        var spend = change.Spend ?? new Dictionary<string, int>();
        var items = choice.GetProperty("items").EnumerateArray().Select(BudgetItem.Read).ToList();
        EnsureKnown(key, spend.Keys, [.. items.Select(item => item.Target)]);
        var budget = choice.GetProperty("budget").GetInt32();
        if (spend.Values.Any(points => points < 0) || spend.Values.Sum(points => (long)points) > budget)
        {
            throw new InvalidInputException($"The choice '{key}' has {budget} points to spend, none of them negative.");
        }

        var before = PluginTexts.Numbers(SelectionOf(context, key), "spend");
        var spent = spend.Where(part => part.Value > 0).ToDictionary(StringComparer.Ordinal);
        EnsureNewTargetsOpen(
            context, key, state, spent.Keys, before.Where(part => part.Value > 0).Select(part => part.Key).ToList());

        var current = PluginTexts.Numbers(context.State(), "values");
        var values = new Dictionary<string, int?>(StringComparer.Ordinal);
        foreach (var item in items)
        {
            var held = current.GetValueOrDefault(item.Target, item.Min);
            var had = before.GetValueOrDefault(item.Target);
            var points = spend.GetValueOrDefault(item.Target);
            if (had == 0 && points == 0)
            {
                values[item.Target] = Math.Max(item.Min, held);
                continue;
            }

            var start = item.Base(held, had);
            values[item.Target] = item.Reached(start, points)
                ?? throw new InvalidInputException(
                    $"{points} points on '{item.Target}' reach no value. From {start} the values cost: "
                    + $"{string.Join(", ", Enumerable.Range(start, item.Highest - start + 1).Select(value => $"{value} for {item.Points(start, value)}"))}.");
        }

        return spent.Count == 0
            ? new ChoiceSelection(null, $"{label}: cleared", Values: values)
            : new ChoiceSelection(
                new JsonObject { ["spend"] = Object(spent) },
                $"{label}: {Listed(spent.Keys.Select(target => $"{context.ValueLabel(target)} {values[target]}"))}",
                Values: values);
    }

    private static void EnsureTakeable(
        string key, string id, IReadOnlyList<OptionCandidate> candidates, bool isAgain = false, bool wasKept = false)
    {
        var candidate = candidates.FirstOrDefault(offered => offered.Id == id)
            ?? throw new InvalidInputException($"The choice '{key}' does not offer the option '{id}'.");
        if (isAgain && !wasKept && !candidate.View.IsRepeatable)
        {
            throw new InvalidInputException(
                $"'{candidate.Name}' cannot be taken again in the choice '{key}', it is taken only once.");
        }

        if ((isAgain ? candidate.View.RepeatReason : candidate.View.Reason) is { } reason)
        {
            throw new InvalidInputException($"'{candidate.Name}' cannot be taken: {reason}");
        }
    }

    private static void EnsureNewTargetsOpen(
        CharacterWorkflowContext context,
        string key,
        JsonElement? state,
        IEnumerable<string> wanted,
        IReadOnlyCollection<string> before)
    {
        var picked = wanted.Where(before.Contains).ToList();
        foreach (var target in wanted.Where(target => !before.Contains(target)))
        {
            var options = new OptionContext(state, picked, context.KeptPicks(key), IgnoresOwned: true);
            if (OptionStatus.Of(target, options).Reason is { } reason)
            {
                throw new InvalidInputException($"'{context.ValueLabel(target)}' cannot be chosen: {reason}");
            }

            picked.Add(target);
        }
    }

    private static void EnsureOnly(string key, StepChoiceChange change, params string[] allowed)
    {
        (string Name, int Count)[] given =
        [
            ("options", change.Options?.Count ?? 0),
            ("entries", change.Entries?.Count ?? 0),
            ("assign", change.Assign?.Count ?? 0),
            ("rolls", change.Rolls?.Count ?? 0),
            ("spend", change.Spend?.Count ?? 0),
        ];
        var foreign = given.Where(field => field.Count > 0 && !allowed.Contains(field.Name)).Select(field => field.Name).ToList();
        if (foreign.Count > 0)
        {
            throw new InvalidInputException(
                $"The choice '{key}' takes {string.Join(" and ", allowed)}, not {string.Join(" and ", foreign)}.");
        }
    }

    private static void EnsureKnown(string key, IEnumerable<string> targets, IReadOnlyCollection<string> known)
    {
        if (targets.FirstOrDefault(target => !known.Contains(target)) is { } unknown)
        {
            throw new InvalidInputException($"The choice '{key}' has no target '{unknown}'. It has: {Listed(known)}.");
        }
    }

    private static void EnsurePossible(string key, IReadOnlyList<Dice> dice, IReadOnlyList<int> rolls)
    {
        if (rolls.Count != dice.Count)
        {
            throw new InvalidInputException($"The choice '{key}' needs {dice.Count} rolls, {rolls.Count} were given.");
        }

        for (var index = 0; index < dice.Count; index++)
        {
            if (rolls[index] < dice[index].Minimum || rolls[index] > dice[index].Maximum)
            {
                throw new InvalidInputException(
                    $"A roll of {rolls[index]} is not possible in the choice '{key}', "
                    + $"it is from {dice[index].Minimum} to {dice[index].Maximum}.");
            }
        }
    }

    private static bool Matches(JsonElement condition, int roll) =>
        condition.ValueKind == JsonValueKind.Number
            ? condition.GetInt32() == roll
            : roll >= condition.GetProperty("min").GetInt32() && roll <= condition.GetProperty("max").GetInt32();

    private static JsonElement? SelectionOf(CharacterWorkflowContext context, string key) =>
        PluginTexts.Field(ChoicesOf(context), key);

    private static JsonElement? ChoicesOf(CharacterWorkflowContext context) =>
        PluginTexts.Field(context.State(), "choices");

    private static string NameIn(IReadOnlyList<OptionCandidate> candidates, string id) =>
        candidates.FirstOrDefault(candidate => candidate.Id == id)?.Name ?? id;

    private static string Listed(IEnumerable<string> texts) => string.Join(", ", texts);

    private static string Listed(CharacterWorkflowContext context, IReadOnlyDictionary<string, int> numbers) =>
        Listed(numbers.Select(part => $"{context.ValueLabel(part.Key)} {part.Value}"));

    private static JsonArray Array(IEnumerable<string> items) => new([.. items.Select(item => (JsonNode)item)]);

    private static JsonArray Array(IEnumerable<int> items) => new([.. items.Select(item => (JsonNode)item)]);

    private static JsonObject Object(IReadOnlyDictionary<string, int> numbers) =>
        new(numbers.Select(part => KeyValuePair.Create(part.Key, (JsonNode?)part.Value)));
}
