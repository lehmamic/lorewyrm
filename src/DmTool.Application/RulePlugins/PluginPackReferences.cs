using System.Text.Json;
using System.Text.RegularExpressions;

namespace DmTool.Application.RulePlugins;

internal static partial class PluginPackReferences
{
    private static readonly Dictionary<string, string> BoundWidgets = new(StringComparer.Ordinal)
    {
        ["hit-points"] = "resources",
        ["experience"] = "values",
        ["toggle"] = "values",
    };

    private static readonly string[] IdentityWidgets = ["text", "entries", "number"];

    public static IReadOnlyList<string> Errors(JsonElement pack)
    {
        var errors = new List<string>();
        var values = pack.TryGetProperty("values", out var definitions)
            ? definitions.EnumerateObject().Select(value => value.Name).Append("level").ToHashSet(StringComparer.Ordinal)
            : ["level"];
        if (pack.TryGetProperty("sheet", out var sheet))
        {
            CheckSheet(sheet, values, errors);
        }

        var sections = pack.TryGetProperty("sheet", out sheet)
            ? Items(sheet, "sections").Select(Id).ToHashSet(StringComparer.Ordinal)
            : [];
        var workflows = Items(pack, "workflows");
        RequireUnique("workflow", workflows, errors);
        foreach (var workflow in workflows)
        {
            var steps = Items(workflow, "steps");
            RequireUnique($"step of workflow '{Id(workflow)}'", steps, errors);
            if (workflow.TryGetProperty("when", out var when))
            {
                RequireValues($"workflow '{Id(workflow)}'", RequiredValues(when), values, errors);
            }

            foreach (var step in steps)
            {
                RequireUnique(
                    $"field of step '{Id(step)}' of workflow '{Id(workflow)}'",
                    Items(step, "fields"),
                    errors);
            }

            errors.AddRange(Items(workflow, "preview")
                .Select(preview => preview.GetString()!)
                .Where(preview => !sections.Contains(preview))
                .Select(preview => $"workflow '{Id(workflow)}' previews the unknown sheet section '{preview}'"));
        }

        if (workflows.Count(workflow => Text(workflow, "kind") == "create") > 1)
        {
            errors.Add("only one workflow can be of kind create");
        }

        errors.AddRange(Items(pack, "facets")
            .Select(facet => $"{Text(facet, "type")}.{Text(facet, "key")}")
            .GroupBy(facet => facet, StringComparer.Ordinal)
            .Where(group => group.Count() > 1)
            .Select(group => $"facet '{group.Key}' is declared twice"));
        CheckEntryFacets(pack, errors);
        CheckRelations(pack, errors);
        CheckEntryTypes(pack, errors);

        CheckEntryViews(pack, errors);
        CheckDeclarations(pack, errors);
        var declared = DeclaredChoices(pack);
        CheckChanges(pack, declared, errors);
        CheckEntryLevels(workflows, errors);
        CheckFeatures(pack, declared, errors);
        CheckLists(declared, errors);
        CheckDetails(pack, errors);
        CheckPreviewSections(pack, errors);
        CheckAliases(pack, errors);
        CheckItemStates(pack, values, errors);
        CheckNoteGroups(pack, errors);
        CheckTables(pack, errors);
        CheckContents(pack, errors);
        RollTableChecks.Check(pack, errors);

        return errors;
    }

    private static HashSet<string> HeaderSections(JsonElement sheet)
    {
        var inArea = Items(sheet, "sections")
            .Where(section => Text(section, "area") == "header" && Text(section, "tab") is null)
            .Select(Id);
        if (!sheet.TryGetProperty("header", out var header))
        {
            return inArea.ToHashSet(StringComparer.Ordinal);
        }

        return new[] { "identity", "progress", "hitPoints", "atZero" }
            .Select(place => Text(header, place))
            .OfType<string>()
            .Concat(Items(header, "core").Select(item => item.GetString()!))
            .Concat(header.TryGetProperty("layout", out var layout) ? LayoutSections(layout) : [])
            .Concat(inArea)
            .ToHashSet(StringComparer.Ordinal);
    }

    private static void CheckPreviewSections(JsonElement pack, List<string> errors)
    {
        if (!pack.TryGetProperty("sheet", out var sheet))
        {
            return;
        }

        var previewed = Items(pack, "workflows")
            .SelectMany(workflow => Items(workflow, "preview").Select(preview => preview.GetString()!))
            .ToHashSet(StringComparer.Ordinal);
        var inHeader = HeaderSections(sheet);
        foreach (var section in Items(sheet, "sections").Where(section => Text(section, "area") == "preview"))
        {
            var id = Id(section);
            var what = $"sheet section '{id}' has the area preview";
            if (Text(section, "tab") is not null)
            {
                errors.Add($"{what} and cannot be on a tab");
            }

            if (inHeader.Contains(id))
            {
                errors.Add($"{what} and cannot be in the sheet header");
            }

            if (!previewed.Contains(id))
            {
                errors.Add($"{what}, so name it in the preview of a workflow");
            }

            foreach (var field in Items(section, "fields"))
            {
                if (Text(field, "widget") is "notes" or "aliases")
                {
                    errors.Add($"{what} and cannot have field '{Id(field)}' of the widget {Text(field, "widget")}");
                }

                if (IsTable(field))
                {
                    errors.Add($"{what} and cannot have field '{Id(field)}' with table");
                }
            }
        }
    }

    private static void CheckDetails(JsonElement pack, List<string> errors)
    {
        foreach (var workflow in Items(pack, "workflows"))
        {
            var fields = Items(workflow, "steps")
                .SelectMany(step => Items(step, "fields").Select(field => (Step: step, Field: field)))
                .ToArray();
            foreach (var (step, field) in fields)
            {
                CheckDetailSection(
                    $"field '{Id(field)}' of step '{Id(step)}' of workflow '{Id(workflow)}'", field, pack, errors);
            }

            if (Text(workflow, "kind") != "create")
            {
                continue;
            }

            var sectioned = fields
                .Where(item => Text(item.Field, "section") is not null)
                .Select(item => Id(item.Field))
                .ToHashSet(StringComparer.Ordinal);
            errors.AddRange(Duplicates(fields.Select(item => Id(item.Field)))
                .Where(sectioned.Contains)
                .Select(id =>
                    $"field '{id}' of workflow '{Id(workflow)}' has a section and is declared twice, give it an id that no other field of the workflow has"));
        }
    }

    private static void CheckDetailSection(string what, JsonElement field, JsonElement pack, List<string> errors)
    {
        if (Text(field, "section") is not { } section)
        {
            return;
        }

        var hasSheet = pack.TryGetProperty("sheet", out var sheet);
        if (!hasSheet || SectionOf(Items(sheet, "sections"), section) is not { } named)
        {
            errors.Add($"{what} names the unknown section '{section}', name a section of the sheet");
            return;
        }

        if (Text(named, "area") == "preview")
        {
            errors.Add($"{what} is in the section '{section}', which is not on the sheet: name a section of the sheet");
            return;
        }

        var bind = $"data.details.{Id(field)}";
        if (!Items(named, "fields").Any(item => Text(item, "bind") == bind))
        {
            errors.Add($"{what} is in the section '{section}', which does not list it: add a field with bind '{bind}' to that section");
        }

        if (HeaderSections(sheet).Contains(section))
        {
            errors.Add($"{what} is in the section '{section}', which is in the sheet header: name a section outside the header");
        }
    }

    private static void CheckAliases(JsonElement pack, List<string> errors)
    {
        if (!pack.TryGetProperty("sheet", out var sheet))
        {
            return;
        }

        var inHeader = HeaderSections(sheet);
        var widgets = Items(sheet, "sections")
            .SelectMany(section => Items(section, "fields")
                .Where(field => Text(field, "widget") == "aliases")
                .Select(field => (Section: section, Field: field)))
            .ToArray();
        for (var index = 0; index < widgets.Length; index++)
        {
            var (section, field) = widgets[index];
            var what = $"field '{Id(field)}' of sheet section '{Id(section)}'";
            if (Text(field, "bind") != "aliases")
            {
                errors.Add($"{what} must be bound to aliases");
            }

            if (inHeader.Contains(Id(section)))
            {
                errors.Add($"{what} is in the sheet header, which cannot show aliases: move it to a section outside the header");
            }

            if (index > 0)
            {
                errors.Add($"{what} is another field of the widget aliases, keep only one on the sheet");
            }
        }
    }

    private static bool IsTable(JsonElement field) =>
        field.TryGetProperty("table", out var table) && table.ValueKind == JsonValueKind.True;

    private static void CheckTables(JsonElement pack, List<string> errors)
    {
        if (!pack.TryGetProperty("sheet", out var sheet))
        {
            return;
        }

        var tables = 0;
        foreach (var section in Items(sheet, "sections"))
        {
            foreach (var field in Items(section, "fields"))
            {
                var what = $"field '{Id(field)}' of sheet section '{Id(section)}'";
                var isPreview = Text(section, "area") == "preview";
                if (field.TryGetProperty("roleLabels", out _) && !IsTable(field) && !isPreview)
                {
                    errors.Add($"{what} has roleLabels, which needs table or a section of the area preview");
                }

                if (!IsTable(field) || isPreview)
                {
                    continue;
                }

                if (Text(field, "widget") != "entries")
                {
                    errors.Add($"{what} has table, which only the widget entries reads");
                }

                if (field.TryGetProperty("facts", out _))
                {
                    errors.Add($"{what} has table, which cannot be used together with facts");
                }

                if (field.TryGetProperty("groupLabels", out _))
                {
                    errors.Add($"{what} has table, which cannot be used together with groupLabels");
                }

                tables++;
                if (tables > 1)
                {
                    errors.Add($"{what} is another field with table, keep only one on the sheet");
                }
            }
        }
    }

    private static void CheckItemStates(JsonElement pack, HashSet<string> values, List<string> errors)
    {
        if (!pack.TryGetProperty("sheet", out var sheet))
        {
            return;
        }

        var fields = Items(sheet, "sections")
            .SelectMany(section => Items(section, "fields")
                .Where(field => field.TryGetProperty("itemState", out _))
                .Select(field => (Section: section, Field: field)))
            .ToArray();
        for (var index = 0; index < fields.Length; index++)
        {
            var (section, field) = fields[index];
            var what = $"field '{Id(field)}' of sheet section '{Id(section)}'";
            if (Text(field, "widget") != "inventory")
            {
                errors.Add($"{what} has itemState, which only the widget inventory reads: move it to the inventory field");
            }

            if (index > 0)
            {
                errors.Add($"{what} is another field with itemState, keep only one on the sheet");
            }

            if (field.GetProperty("itemState").TryGetProperty("limit", out var limit)
                && Text(limit, "resource") is { } resource
                && !values.Contains(resource))
            {
                errors.Add($"{what} limits its item state by the unknown value '{resource}': declare it in values");
            }
        }
    }

    [GeneratedRegex(@"^[a-z0-9]+(-[a-z0-9]+)*\z")]
    private static partial Regex GroupId();

    private static void CheckNoteGroups(JsonElement pack, List<string> errors)
    {
        const string Prefix = "notes.";
        if (!pack.TryGetProperty("sheet", out var sheet))
        {
            return;
        }

        var bound = new HashSet<string>(StringComparer.Ordinal);
        foreach (var section in Items(sheet, "sections"))
        {
            foreach (var field in Items(section, "fields"))
            {
                if (Text(field, "widget") != "notes"
                    || Text(field, "bind") is not { } bind
                    || !bind.StartsWith(Prefix, StringComparison.Ordinal))
                {
                    continue;
                }

                var what = $"field '{Id(field)}' of sheet section '{Id(section)}'";
                var group = bind[Prefix.Length..];
                if (group.Length > 64 || !GroupId().IsMatch(group))
                {
                    errors.Add($"{what} is bound to '{bind}': after notes. comes an id of at most 64 lower-case letters, digits and single hyphens");
                }
                else if (!field.TryGetProperty("label", out _))
                {
                    errors.Add($"{what} is bound to '{bind}' and has no label, add one that names the note group");
                }
                else if (!bound.Add(group))
                {
                    errors.Add($"{what} is another field bound to '{bind}', keep each note group only once on the sheet");
                }
            }
        }
    }

    public static void CheckContents(JsonElement pack, List<string> errors)
    {
        var current = new Dictionary<string, string>(StringComparer.Ordinal);
        foreach (var entry in Items(pack, "entries"))
        {
            foreach (var former in Items(entry, "replaces"))
            {
                current[former.GetString()!] = Id(entry);
            }
        }

        foreach (var entry in Items(pack, "entries"))
        {
            var id = Id(entry);
            var parts = Items(entry, "contents")
                .Select(part => Text(part, "entry")!)
                .Select(part => current.GetValueOrDefault(part, part))
                .ToArray();
            if (parts.Contains(id, StringComparer.Ordinal))
            {
                errors.Add($"entry '{id}' holds itself, take it out of its contents");
            }

            errors.AddRange(parts
                .GroupBy(part => part, StringComparer.Ordinal)
                .Where(group => group.Count() > 1)
                .Select(group => $"entry '{id}' holds '{group.Key}' twice, name it once with the whole quantity"));
        }
    }

    private static void CheckEntryViews(JsonElement pack, List<string> errors)
    {
        if (!pack.TryGetProperty("entryViews", out var views))
        {
            return;
        }

        foreach (var view in views.EnumerateObject())
        {
            RequireUnique($"group of the view of '{view.Name}'", Items(view.Value, "groups"), errors);
            errors.AddRange(Items(view.Value, "facts")
                .Where(fact => (Text(fact, "format") == "price") != fact.TryGetProperty("currencies", out _))
                .Select(fact => $"fact '{Id(fact)}' of the view of '{view.Name}' needs the format price and currencies together"));
            errors.AddRange(Items(view.Value, "badges")
                .Where(badge => badge.TryGetProperty("entry", out _) && badge.TryGetProperty("description", out _))
                .Select(badge => $"badge '{Id(badge)}' of the view of '{view.Name}' has entry and description, use only one"));
        }
    }

    public static void CheckEntryFacets(JsonElement declaring, List<string> errors) =>
        errors.AddRange(Items(declaring, "facets")
            .Where(facet => facet.TryGetProperty("values", out _) && facet.TryGetProperty("entryType", out _))
            .Select(facet => $"facet '{Text(facet, "type")}.{Text(facet, "key")}' has values and entryType, use only one"));

    private static void CheckEntryTypes(JsonElement pack, List<string> errors)
    {
        var types = Items(pack, "entryTypes");
        errors.AddRange(Duplicates(types.Select(type => Text(type, "type")!))
            .Select(type => $"entry type '{type}' is declared twice"));
        errors.AddRange(types
            .Where(type => type.TryGetProperty("icon", out var icon)
                           && Text(icon, "path") is { } path && !IconPath.IsValid(path))
            .Select(type => $"entry type '{Text(type, "type")}' has an icon that is no valid SVG path data"));
    }

    private static void CheckRelations(JsonElement pack, List<string> errors)
    {
        if (!pack.TryGetProperty("entryViews", out var views))
        {
            return;
        }

        var facets = Items(pack, "facets");
        foreach (var view in views.EnumerateObject())
        {
            var relations = Items(view.Value, "relations");
            errors.AddRange(Duplicates(relations.Select(relation => Text(relation, "facet")!))
                .Select(facet => $"relation '{facet}' of the view of '{view.Name}' is declared twice"));
            foreach (var relation in relations)
            {
                var key = Text(relation, "facet")!;
                var what = $"relation '{key}' of the view of '{view.Name}'";
                var declared = facets
                    .Where(facet => Text(facet, "type") == view.Name && Text(facet, "key") == key)
                    .ToArray();
                if (declared.Length == 0)
                {
                    errors.Add($"{what} needs the facet '{view.Name}.{key}'");
                }
                else if (relation.TryGetProperty("reverse", out _) && Text(declared[0], "entryType") is null)
                {
                    errors.Add($"{what} has reverse, so its facet needs entryType");
                }
            }
        }
    }

    private static void CheckDeclarations(JsonElement pack, List<string> errors)
    {
        RequireUnique("rule option", Items(pack, "ruleOptions"), errors);
        RequireUnique("addition kind", Items(pack, "additionKinds"), errors);
        if (pack.TryGetProperty("crafting", out var crafting))
        {
            CheckCurrencies("crafting.currencies", Items(crafting, "currencies"), errors);
        }
    }

    private static void CheckCurrencies(string where, IReadOnlyList<JsonElement> currencies, List<string> errors)
    {
        errors.AddRange(Duplicates(currencies.Select(currency => Text(currency, "key")!))
            .Select(key => $"{where}: the key '{key}' is used twice, give each coin its own key."));
        var values = currencies.Select(currency => currency.GetProperty("value").GetInt32()).Order().ToArray();
        if (values.FirstOrDefault() != 1)
        {
            errors.Add($"{where}: no coin has the value 1, give the values in the smallest unit.");
        }

        errors.AddRange(values.Zip(values.Skip(1))
            .Where(pair => pair.Second % pair.First != 0)
            .Select(pair => $"{where}: the value {pair.First} does not divide {pair.Second}, change cannot be given."));
    }

    private sealed record DeclaredChoice(JsonElement Choice, string Owner, bool IsOfCreation)
    {
        public string What => $"choice '{Id(Choice)}' of {Owner}";
    }

    private static DeclaredChoice[] DeclaredChoices(JsonElement pack)
    {
        var ofEntries = Items(pack, "entries")
            .SelectMany(entry => EntryChoices(entry)
                .Select(choice => new DeclaredChoice(choice, $"entry '{Id(entry)}'", true)));
        var ofSteps = Items(pack, "workflows")
            .SelectMany(workflow => Items(workflow, "steps")
                .SelectMany(step => WithNested(Items(step, "choices"))
                    .Select(choice => new DeclaredChoice(
                        choice,
                        $"step '{Id(step)}' of workflow '{Id(workflow)}'",
                        Text(workflow, "kind") == "create"))));

        return [.. ofEntries, .. ofSteps];
    }

    private static void CheckChanges(JsonElement pack, IReadOnlyList<DeclaredChoice> declared, List<string> errors)
    {
        var rests = pack.TryGetProperty("sheet", out var sheet)
            ? Items(sheet, "rests").Select(Id).ToHashSet(StringComparer.Ordinal)
            : [];
        var advances = Items(pack, "workflows")
            .Where(workflow => Text(workflow, "kind") == "advance")
            .Select(Id)
            .ToHashSet(StringComparer.Ordinal);
        foreach (var item in declared)
        {
            var occasions = ChoiceChanges.Of(item.Choice).Select(change => change.At).ToArray();
            if (occasions.Length == 0)
            {
                continue;
            }

            CheckOccasions(item, occasions, rests, advances, errors);
            if (!item.IsOfCreation)
            {
                var change = item.Choice.TryGetProperty("changeAt", out _) ? "changes at a rest" : "can change";
                errors.Add($"{item.What} {change}, which needs a workflow of the kind create");
            }

            if (WithNested([item.Choice]).Skip(1).Any(choice => Text(choice, "type") is not ("pick" or "assign")))
            {
                errors.Add($"{item.What} can change, so its options can only open choices of the type pick or assign");
            }
        }
    }

    private static void CheckOccasions(
        DeclaredChoice item,
        string[] occasions,
        HashSet<string> rests,
        HashSet<string> advances,
        List<string> errors)
    {
        if (!item.Choice.TryGetProperty("changes", out _))
        {
            errors.AddRange(occasions
                .Where(at => !rests.Contains(at))
                .Select(at => $"{item.What} changes at the unknown rest '{at}'"));
            return;
        }

        errors.AddRange(Duplicates(occasions).Select(at => $"{item.What} names '{at}' twice in changes"));
        foreach (var at in occasions.Distinct(StringComparer.Ordinal))
        {
            if (rests.Contains(at) && advances.Contains(at))
            {
                errors.Add($"{item.What} changes at '{at}', which is a rest and a workflow");
            }
            else if (!rests.Contains(at) && !advances.Contains(at))
            {
                errors.Add($"{item.What} changes at '{at}', which is no rest of the sheet and no workflow of the kind advance");
            }
        }
    }

    private static void CheckEntryLevels(IEnumerable<JsonElement> workflows, List<string> errors)
    {
        var isDeclared = false;
        foreach (var workflow in workflows)
        {
            if (!workflow.TryGetProperty("entryLevels", out var levels))
            {
                continue;
            }

            var what = $"workflow '{Id(workflow)}'";
            if (Text(workflow, "kind") != "advance")
            {
                errors.Add($"{what} has entryLevels, which needs the kind advance");
            }

            if (isDeclared)
            {
                errors.Add($"{what} is another workflow with entryLevels, keep it on only one");
            }

            isDeclared = true;
            var rising = Text(levels, "choice");
            errors.AddRange(Items(workflow, "steps").SelectMany(step => Items(step, "choices")
                .Where(choice => Id(choice) == rising && !PicksOneEntry(choice))
                .Select(_ =>
                    $"choice '{rising}' of step '{Id(step)}' of {what} decides which entry rises, so it must be of the type pick with count 1 and from")));
        }
    }

    private static bool PicksOneEntry(JsonElement choice) =>
        Text(choice, "type") == "pick"
        && choice.TryGetProperty("count", out var count)
        && count.ValueKind == JsonValueKind.Number
        && count.GetInt32() == 1
        && choice.TryGetProperty("from", out _);

    private static void CheckFeatures(JsonElement pack, IReadOnlyList<DeclaredChoice> declared, List<string> errors)
    {
        var entries = Items(pack, "entries").Select(Id).ToHashSet(StringComparer.Ordinal);
        foreach (var item in declared)
        {
            errors.AddRange(ChoiceChanges.Of(item.Choice)
                .Select(change => change.Feature)
                .Prepend(Text(item.Choice, "feature"))
                .OfType<string>()
                .Distinct(StringComparer.Ordinal)
                .Where(feature => !entries.Contains(feature))
                .Select(feature => $"{item.What} names the feature '{feature}', which the pack does not have"));
        }
    }

    private static void CheckLists(IReadOnlyList<DeclaredChoice> declared, List<string> errors)
    {
        var firstOfList = new Dictionary<string, DeclaredChoice>(StringComparer.Ordinal);
        foreach (var item in declared)
        {
            if (Text(item.Choice, "type") != "pick" || Text(item.Choice, "list") is not { } list)
            {
                continue;
            }

            if (!firstOfList.TryGetValue(list, out var first))
            {
                firstOfList.Add(list, item);
            }
            else if (OfferOf(first.Choice) != OfferOf(item.Choice))
            {
                errors.Add($"choices of the list '{list}' offer different options: {first.What} and {item.What}");
            }
        }
    }

    private static string OfferOf(JsonElement choice)
    {
        static string[]? Sorted(IEnumerable<string>? items) => items?.Order(StringComparer.Ordinal).ToArray();
        var options = choice.TryGetProperty("options", out _) ? Sorted(Items(choice, "options").Select(Id)) : null;
        var from = choice.TryGetProperty("from", out var filter)
            ? new[] { "types", "tags", "anyTags", "ids", "exceptIds" }
                .Select(name => filter.TryGetProperty(name, out _)
                    ? Sorted(Items(filter, name).Select(item => item.GetString()!))
                    : null)
                .ToArray()
            : null;

        return JsonSerializer.Serialize(new { options, from });
    }

    internal static IEnumerable<JsonElement> EntryChoices(JsonElement entry)
    {
        var steps = entry.TryGetProperty("progression", out var progression) ? Items(progression, "steps") : [];
        return WithNested(
        [
            .. Items(entry, "choices"),
            .. GrantedChoices(entry),
            .. steps.SelectMany(step => Items(step, "choices").Concat(GrantedChoices(step))),
        ]);
    }

    internal static (int Progress, IReadOnlyList<JsonElement> Steps) ReachedSteps(
        JsonElement entry, JsonElement character, int level)
    {
        if (!entry.TryGetProperty("progression", out var progression))
        {
            return (level, []);
        }

        var track = Text(progression, "track")!;
        var progress = track == "level" ? level
            : character.GetProperty("values").TryGetProperty(track, out var value) ? value.GetInt32() : 0;
        return (progress, [.. Items(progression, "steps").Where(step => step.GetProperty("at").GetInt32() <= progress)]);
    }

    internal static IEnumerable<(string Key, JsonElement Choice)> OpenEntryChoices(
        JsonElement entry, JsonElement character, int level)
    {
        var (progress, steps) = ReachedSteps(entry, character, level);
        var pending = new Queue<JsonElement>(
        [
            .. Items(entry, "choices")
                .Where(choice => (choice.TryGetProperty("level", out var from) ? from.GetInt32() : 0) <= progress),
            .. steps.SelectMany(step => Items(step, "choices")),
            .. GrantedChoices(entry),
            .. steps.SelectMany(GrantedChoices),
        ]);
        var seen = new HashSet<string>(StringComparer.Ordinal);
        var made = character.GetProperty("choices");
        while (pending.TryDequeue(out var choice))
        {
            var key = $"{Id(entry)}#{Id(choice)}";
            if (!seen.Add(key))
            {
                continue;
            }

            yield return (key, choice);

            var picked = made.TryGetProperty(key, out var selection)
                ? Items(selection, "options").Select(option => option.GetString()).ToHashSet(StringComparer.Ordinal)
                : [];
            foreach (var next in FixedOptions(choice).Where(option => picked.Contains(Id(option))).SelectMany(GrantedChoices))
            {
                pending.Enqueue(next);
            }
        }
    }

    private static IEnumerable<JsonElement> WithNested(IEnumerable<JsonElement> choices) =>
        choices.SelectMany(choice => WithNested(FixedOptions(choice).SelectMany(GrantedChoices)).Prepend(choice));

    private static IEnumerable<JsonElement> FixedOptions(JsonElement choice) =>
        Items(choice, "options").Concat(Items(choice, "rows").Select(row => row.GetProperty("result")));

    private static IEnumerable<JsonElement> GrantedChoices(JsonElement granting) =>
        Items(granting, "grants")
            .Where(grant => Text(grant, "type") == "choice")
            .Select(grant => grant.GetProperty("choice"));

    private static void CheckSheet(JsonElement sheet, HashSet<string> values, List<string> errors)
    {
        var tabs = Items(sheet, "tabs");
        var sections = Items(sheet, "sections");
        RequireUnique("sheet tab", tabs, errors);
        RequireUnique("sheet section", sections, errors);
        RequireUnique("action group", Items(sheet, "actionGroups"), errors);

        foreach (var section in sections)
        {
            if (Text(section, "tab") is { } tab && !tabs.Any(item => Id(item) == tab))
            {
                errors.Add($"sheet section '{Id(section)}' is on the unknown tab '{tab}'");
            }

            var fields = Items(section, "fields");
            RequireUnique($"field of sheet section '{Id(section)}'", fields, errors);
            errors.AddRange(fields
                .Where(field => Text(field, "widget") == "pool-roller"
                                && !(field.TryGetProperty("action", out var action) && Text(action, "type") == "pool"))
                .Select(field => $"field '{Id(field)}' of sheet section '{Id(section)}' needs an action of type pool"));
            foreach (var field in fields)
            {
                CheckBinding($"field '{Id(field)}' of sheet section '{Id(section)}'", field, values, errors);
                CheckIcons($"field '{Id(field)}' of sheet section '{Id(section)}'", field, errors);
            }
        }

        if (sheet.TryGetProperty("header", out var header))
        {
            CheckHeader(header, sections, errors);
        }

        if (sheet.TryGetProperty("print", out var print))
        {
            CheckPrint(Items(print, "pages"), errors);
        }

        var rests = Items(sheet, "rests");
        RequireUnique("rest", rests, errors);
        foreach (var rest in rests)
        {
            JsonElement[] spent =
            [
                .. rest.TryGetProperty("spend", out var spend) ? [spend] : Array.Empty<JsonElement>(),
                .. Items(rest, "spends"),
            ];
            RequireValues(
                $"rest '{Id(rest)}'",
                [
                    .. Items(rest, "clears").Select(key => key.GetString()!),
                    .. spent.SelectMany(kind => kind.EnumerateObject()).Select(part => part.Value.GetString()!),
                ],
                values,
                errors);
            errors.AddRange(Duplicates(spent.Select(kind => Text(kind, "resource")!))
                .Select(resource => $"rest '{Id(rest)}' spends the resource '{resource}' twice, name it once in spends"));
        }
    }

    private static void CheckHeader(JsonElement header, IReadOnlyList<JsonElement> sections, List<string> errors)
    {
        var identity = Text(header, "identity");
        var hitPoints = Text(header, "hitPoints");
        var atZero = Text(header, "atZero");
        string[] placed =
        [
            .. new[] { identity, Text(header, "progress"), hitPoints, atZero }.OfType<string>(),
            .. Items(header, "core").Select(item => item.GetString()!),
        ];
        var layout = header.TryGetProperty("layout", out var composed) ? composed : (JsonElement?)null;
        errors.AddRange(Duplicates(placed).Select(id => $"sheet section '{id}' is placed twice in the sheet header"));
        foreach (var id in placed.Concat(layout is { } named ? LayoutSections(named) : []).Distinct(StringComparer.Ordinal))
        {
            if (SectionOf(sections, id) is not { } section)
            {
                errors.Add($"sheet header places the unknown section '{id}'");
            }
            else if (Text(section, "tab") is not null)
            {
                errors.Add($"sheet section '{id}' is in the sheet header and cannot be on a tab");
            }
        }

        if (atZero is not null && hitPoints is null)
        {
            errors.Add($"sheet section '{atZero}' is in the sheet header at atZero, which needs hitPoints");
        }

        if (SectionOf(sections, hitPoints) is { } points
            && Items(points, "fields").Count(field => Text(field, "widget") == "hit-points") != 1)
        {
            errors.Add(
                $"sheet section '{hitPoints}' is in the sheet header at hitPoints and needs exactly one field of the widget hit-points");
        }

        if (SectionOf(sections, identity) is { } line)
        {
            foreach (var field in Items(line, "fields"))
            {
                var what = $"field '{Id(field)}' of sheet section '{identity}' is in the sheet header at identity";
                if (!IdentityWidgets.Contains(Text(field, "widget"), StringComparer.Ordinal))
                {
                    errors.Add($"{what}, which takes only text, entries and number");
                }
                else if (Text(field, "edit") is not null)
                {
                    errors.Add($"{what}, which cannot be edited");
                }
            }
        }

        if (layout is { } given)
        {
            CheckLayout(header, given, errors);
        }
    }

    private static JsonElement[] Columns(JsonElement layout) =>
        [.. Items(layout, "rows").SelectMany(row => Items(row, "columns"))];

    private static string[] LayoutSections(JsonElement layout) =>
        [.. Columns(layout).SelectMany(column => Items(column, "blocks")).Select(block => Text(block, "section")).OfType<string>()];

    private static void CheckLayout(JsonElement header, JsonElement layout, List<string> errors)
    {
        var identity = Text(header, "identity");
        var progress = Text(header, "progress");
        var hitPoints = Text(header, "hitPoints");
        var atZero = Text(header, "atZero");
        var columns = Columns(layout);
        string[] columnIds = [.. columns.Select(Id)];
        var sections = LayoutSections(layout);
        string[] parts =
        [
            .. columns.SelectMany(column => Items(column, "blocks")).Select(block => Text(block, "part")).OfType<string>(),
        ];
        errors.AddRange(Duplicates(sections)
            .Select(id => $"sheet section '{id}' is placed twice in the sheet header layout"));
        errors.AddRange(Duplicates(parts).Select(part => $"part '{part}' is placed twice in the sheet header layout"));
        errors.AddRange(Duplicates(columnIds).Select(id => $"sheet header column '{id}' is declared twice"));
        foreach (var (place, id) in new[] { ("hitPoints", hitPoints), ("atZero", atZero) })
        {
            if (id is not null && sections.Contains(id, StringComparer.Ordinal))
            {
                errors.Add($"sheet section '{id}' is in the sheet header at {place}, which the layout places as the part hitPoints");
            }
        }

        var hasCard = parts.Contains("hitPoints", StringComparer.Ordinal);
        if (hasCard && hitPoints is null)
        {
            errors.Add("sheet header layout places the part hitPoints, which needs hitPoints");
        }

        if (header.TryGetProperty("core", out _))
        {
            errors.Add("sheet header cannot have core together with layout, which places those sections itself");
        }

        foreach (var (place, id) in new[] { ("identity", identity), ("progress", progress) })
        {
            if (id is not null && !sections.Contains(id, StringComparer.Ordinal))
            {
                errors.Add($"sheet section '{id}' is in the sheet header at {place} but not in its layout");
            }
        }

        if (hitPoints is not null && !hasCard)
        {
            errors.Add($"sheet section '{hitPoints}' is in the sheet header at hitPoints but its layout has no part hitPoints");
        }

        if (layout.TryGetProperty("compact", out _))
        {
            string[] compact = [.. Items(layout, "compact").Select(item => item.GetString()!)];
            if (compact.Length != columnIds.Distinct(StringComparer.Ordinal).Count()
                || !columnIds.All(id => compact.Contains(id, StringComparer.Ordinal)))
            {
                errors.Add("compact of the sheet header layout must name every column exactly once");
            }
        }

        errors.AddRange(columns
            .Where(column => Items(column, "blocks").Skip(1).Any(block => Text(block, "part") == "avatar"))
            .Select(column => $"part avatar must be the first block of sheet header column '{Id(column)}'"));
    }

    private static JsonElement? SectionOf(IReadOnlyList<JsonElement> sections, string? id)
    {
        foreach (var section in sections)
        {
            if (Id(section) == id)
            {
                return section;
            }
        }

        return null;
    }

    private static void CheckPrint(IReadOnlyList<JsonElement> pages, List<string> errors)
    {
        RequireUnique("print block", [.. pages.SelectMany(page => Items(page, "blocks"))], errors);
        errors.AddRange(pages.SelectMany(page => Items(page, "blocks")
            .Where(block => Number(block, "x") + Number(block, "width") > Number(page, "width")
                            || Number(block, "y") + Number(block, "height") > Number(page, "height"))
            .Select(block => $"print block '{Id(block)}' is outside its page")));
    }

    private static void CheckBinding(string what, JsonElement field, HashSet<string> values, List<string> errors)
    {
        if (!BoundWidgets.TryGetValue(Text(field, "widget")!, out var scope))
        {
            return;
        }

        var bind = Text(field, "bind")!;
        if (bind.StartsWith($"{scope}.", StringComparison.Ordinal))
        {
            RequireValues(what, [bind[(scope.Length + 1)..]], values, errors);
        }
        else
        {
            errors.Add($"{what} must be bound to {scope}");
        }
    }

    private static void CheckIcons(string what, JsonElement field, List<string> errors)
    {
        if (field.TryGetProperty("icons", out var icons))
        {
            errors.AddRange(icons.EnumerateObject()
                .Where(icon => Text(icon.Value, "path") is { } path && !IconPath.IsValid(path))
                .Select(icon => $"{what} has an icon for '{icon.Name}' that is no valid SVG path data"));
        }
    }

    private static IEnumerable<string> RequiredValues(JsonElement prerequisite)
    {
        if (prerequisite.TryGetProperty("not", out var not))
        {
            return RequiredValues(not);
        }

        return Text(prerequisite, "value") is { } value
            ? [value]
            : Items(prerequisite, "all").Concat(Items(prerequisite, "any")).SelectMany(RequiredValues);
    }

    private static void RequireValues(
        string what,
        IEnumerable<string> keys,
        HashSet<string> values,
        List<string> errors) =>
        errors.AddRange(keys
            .Where(key => !values.Contains(key))
            .Select(key => $"{what} uses the unknown value '{key}'"));

    private static void RequireUnique(string what, IReadOnlyList<JsonElement> items, List<string> errors) =>
        errors.AddRange(Duplicates(items.Select(Id)).Select(id => $"{what} '{id}' is declared twice"));

    private static IEnumerable<string> Duplicates(IEnumerable<string> ids) =>
        ids.GroupBy(id => id, StringComparer.Ordinal)
            .Where(group => group.Count() > 1)
            .Select(group => group.Key);

    private static JsonElement[] Items(JsonElement element, string property) =>
        element.TryGetProperty(property, out var items) ? [.. items.EnumerateArray()] : [];

    private static string Id(JsonElement element) => element.GetProperty("id").GetString()!;

    private static int Number(JsonElement element, string property) => element.GetProperty(property).GetInt32();

    private static string? Text(JsonElement element, string property) =>
        element.TryGetProperty(property, out var value) ? value.GetString() : null;
}
