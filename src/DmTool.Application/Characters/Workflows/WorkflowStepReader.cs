using System.Numerics;
using System.Text.Json;
using DmTool.Application.Exceptions;

namespace DmTool.Application.Characters.Workflows;

// The steps of the open workflow and one of them in detail, like the workflow screen of the app
internal static class WorkflowStepReader
{
    private const string NameKind = "name";
    private const string NameLabel = "Name";
    private const string NameProblem = "Give the character a name.";

    // Hidden are the steps whose condition is not met and the empty ones that hide, but never the current one
    public static async Task<IReadOnlyList<WorkflowStepSummaryResponse>> ListAsync(
        CharacterWorkflowContext context, string currentStepId)
    {
        var steps = new List<WorkflowStepSummaryResponse>();
        if (context.Workflow.Kind == PluginWorkflow.Create)
        {
            steps.Add(new WorkflowStepSummaryResponse(
                PluginWorkflow.NameStepId,
                NameLabel,
                currentStepId == PluginWorkflow.NameStepId,
                ProblemsOfName(context.Character.Name).Count));
        }

        var ruled = context.Ruled();
        var state = context.State();
        foreach (var step in context.Workflow.Steps.Where(step => step.AppliesTo(state)))
        {
            var isCurrent = step.Id == currentStepId;
            if (!isCurrent && step.HideEmpty && await IsEmptyAsync(context, step, ruled, state))
            {
                continue;
            }

            var (issues, _) = await context.Check.IssuesAsync(step, ruled, state, context.Cancellation);
            steps.Add(new WorkflowStepSummaryResponse(
                step.Id, PluginTexts.In(step.Label, context.Locale) ?? step.Id, isCurrent, issues.Count));
        }

        return steps;
    }

    public static IReadOnlyList<string> ProblemsOfName(string? name) =>
        string.IsNullOrWhiteSpace(name) ? [NameProblem] : [];

    public static async Task<WorkflowStepResponse> ReadAsync(
        CharacterWorkflowContext context, string stepId, string? choiceKey, OptionPaging paging)
    {
        if (context.Workflow.Kind == PluginWorkflow.Create && stepId == PluginWorkflow.NameStepId)
        {
            return new WorkflowStepResponse(
                stepId, NameLabel, null, NameKind, [], null, [], [], null, [], ProblemsOfName(context.Character.Name));
        }

        var step = context.Workflow.Steps.Single(candidate => candidate.Id == stepId);
        var ruled = context.Ruled();
        var state = context.State();
        var options = await context.Check.OptionsAsync(step, ruled, context.Cancellation);
        var offered = await context.Check.ChoicesOfAsync(step, options, state, context.Cancellation);
        if (choiceKey is not null && offered.All(open => open.Key != choiceKey))
        {
            throw new InvalidInputException(
                $"The step '{step.Id}' does not offer the choice '{choiceKey}'. It offers: {Listed(offered.Select(open => open.Key))}.");
        }

        var choices = new List<WorkflowChoiceResponse>();
        foreach (var (key, choice) in offered.Where(open => choiceKey is null || open.Key == choiceKey))
        {
            var states = PluginTexts.Field(PluginTexts.Field(options, "states"), key);
            choices.Add(await WorkflowChoiceReader.ReadAsync(context, key, choice, states, paging));
        }

        var (issues, _) = await context.Check.IssuesAsync(step, ruled, state, context.Cancellation);
        var gains = new List<WorkflowNamedResponse>();
        foreach (var id in PluginTexts.Strings(options, "gains"))
        {
            gains.Add(new WorkflowNamedResponse(id, await context.NameOfAsync(id)));
        }

        return new WorkflowStepResponse(
            step.Id,
            PluginTexts.In(step.Label, context.Locale) ?? step.Id,
            PluginTexts.In(step.Description, context.Locale),
            step.Kind ?? string.Empty,
            choices,
            choiceKey is null && HasEntryList(step)
                ? await OptionPages.CreateAsync(context, await EntriesAsync(context, step, options), paging)
                : null,
            ValuesOf(context, step, state),
            FieldsOf(context, step, state),
            choiceKey is null && PluginTexts.Field(options, "shop") is { } shop
                ? await ShopAsync(context, shop, state, paging)
                : null,
            gains,
            [.. issues.Select(issue => issue.Message).Distinct(StringComparer.Ordinal)]);
    }

    public static bool HasEntryList(PluginWorkflowStep step) =>
        step.Kind is PluginWorkflowStep.SelectEntryKind or PluginWorkflowStep.EquipmentKind;

    // The list of a step that selects entries or equipment
    public static async Task<IReadOnlyList<OptionCandidate>> EntriesAsync(
        CharacterWorkflowContext context, PluginWorkflowStep step, JsonElement options)
    {
        var own = PluginTexts.Items(context.State(), "entries")
            .Where(entry => PluginTexts.String(entry, "as") != CharacterShop.PurchasedRole)
            .ToList();
        var picked = own.Select(entry => PluginTexts.String(entry, "id")!).ToList();
        var owned = await OwnedOfStepAsync(context, step);
        var offered = await context.OfferedAsync(step.Entries);
        var restricted = PluginTexts.Field(options, "entries") is null ? null : PluginTexts.Strings(options, "entries");
        var ids = offered.Select(entry => PluginTexts.String(entry, "id")!)
            .Where(id => restricted?.Contains(id) != false)
            .ToList();
        var isEquipment = step.Kind == PluginWorkflowStep.EquipmentKind;
        if (isEquipment)
        {
            ids.AddRange(owned.Where(id => !ids.Contains(id)));
        }

        var view = new OptionContext(
            PluginTexts.Field(options, "offer"), picked, context.KeptEntries, isEquipment ? null : owned);
        var candidates = new List<OptionCandidate>();
        foreach (var id in ids.Distinct(StringComparer.Ordinal))
        {
            var isChosen = picked.Contains(id);
            var equipped = isEquipment && isChosen
                ? own.Any(entry => PluginTexts.String(entry, "id") == id
                                   && PluginTexts.String(entry, "as") == CharacterDraftEditor.EquippedRole)
                : (bool?)null;
            candidates.Add((await context.FindAsync(id) is { } entry
                    ? OptionPages.OfEntry(context, entry, isChosen, OptionStatus.Of(id, view))
                    : new OptionCandidate(id, id, [], isChosen, OptionStatus.Of(id, view)))
                with { IsEquipped = equipped });
        }

        return candidates;
    }

    // Twin of ownedIdsOfStep of the app
    public static async Task<IReadOnlyList<string>> OwnedOfStepAsync(CharacterWorkflowContext context, PluginWorkflowStep step)
    {
        var filter = step.Entries is { } declared ? PluginEntryFilter.Parse(declared) : null;
        var owned = new List<string>();
        foreach (var entry in PluginTexts.Items(context.State(), "entries")
                     .Where(entry => PluginTexts.String(entry, "as") != CharacterShop.PurchasedRole))
        {
            var id = PluginTexts.String(entry, "id")!;
            var found = await context.FindAsync(id);
            var matches = found is { } rules
                ? filter?.Matches(id, PluginTexts.String(rules, "type")!, PluginTexts.Strings(rules, "tags")) != false
                : filter?.Types?.Contains(id.Split(':').ElementAtOrDefault(1) ?? string.Empty) == true;
            if (matches)
            {
                owned.Add(id);
            }
        }

        return owned;
    }

    private static async Task<bool> IsEmptyAsync(
        CharacterWorkflowContext context, PluginWorkflowStep step, string ruled, JsonElement state)
    {
        var options = await context.Check.OptionsAsync(step, ruled, context.Cancellation);
        return !PluginTexts.Items(options, "gains").Any()
               && PluginTexts.Field(options, "shop") is null
               && !(step.Kind == PluginWorkflowStep.EquipmentKind && CharacterShop.PurchasesOf(state).Count > 0)
               && (await context.Check.ChoicesOfAnyStepAsync(step, options, state, context.Cancellation)).Count == 0;
    }

    private static IReadOnlyList<WorkflowValueResponse> ValuesOf(
        CharacterWorkflowContext context, PluginWorkflowStep step, JsonElement state)
    {
        var values = PluginTexts.Numbers(state, "values");
        return
        [
            .. step.Values.Select(key => new WorkflowValueResponse(
                key,
                context.ValueLabel(key),
                PluginTexts.Number(context.ValueDefinition(key), "min"),
                PluginTexts.Number(context.ValueDefinition(key), "max"),
                values.TryGetValue(key, out var value) ? value : null)),
        ];
    }

    private static IReadOnlyList<WorkflowFieldResponse> FieldsOf(
        CharacterWorkflowContext context, PluginWorkflowStep step, JsonElement state)
    {
        var details = PluginTexts.Field(PluginTexts.Field(state, "data"), "details");
        return
        [
            .. step.Fields.Select(field => new WorkflowFieldResponse(
                field.Id,
                PluginTexts.In(field.Label, context.Locale) ?? field.Id,
                field.MaxLength,
                field.Options is null
                    ? null
                    : [.. field.Choices.Select(choice => new WorkflowNamedResponse(
                        choice.Id, PluginTexts.In(choice.Label, context.Locale) ?? choice.Id))],
                PluginTexts.String(details, field.Id) ?? string.Empty)),
        ];
    }

    private static async Task<WorkflowShopResponse> ShopAsync(
        CharacterWorkflowContext context, JsonElement declared, JsonElement state, OptionPaging paging)
    {
        var shop = new CharacterShop(declared);
        var purchases = new List<WorkflowPurchaseResponse>();
        var spent = BigInteger.Zero;
        foreach (var purchase in CharacterShop.PurchasesOf(state))
        {
            var id = PluginTexts.String(purchase, "id")!;
            spent += shop.WorthOf(purchase, await context.FindAsync(id)) ?? BigInteger.Zero;
            purchases.Add(new WorkflowPurchaseResponse(
                id,
                await context.NameOfAsync(id),
                PluginTexts.Field(purchase, "bundle")?.GetInt64(),
                PluginTexts.Field(purchase, "quantity")?.GetInt64() ?? 1));
        }

        var items = new List<OptionCandidate>();
        foreach (var entry in await context.OfferedAsync(PluginTexts.Field(declared, "entries")))
        {
            var offers = shop.OffersOf(entry);
            if (offers.Count > 0)
            {
                var id = PluginTexts.String(entry, "id")!;
                items.Add(OptionPages.OfEntry(context, entry, purchases.Any(purchase => purchase.EntryId == id)) with
                {
                    Prices =
                    [
                        .. offers.OrderBy(offer => offer.Key).Select(offer =>
                            new WorkflowPriceResponse(offer.Key == 0 ? null : (long)offer.Key, offer.Value)),
                    ],
                });
            }
        }

        return new WorkflowShopResponse(
            (long)shop.Budget,
            (long)spent,
            [.. shop.Currencies.OrderByDescending(currency => currency.Value)
                .Select(currency => new WorkflowCurrencyResponse(currency.Key, currency.Value))],
            purchases,
            await OptionPages.CreateAsync(context, items, paging));
    }

    private static string Listed(IEnumerable<string> keys) => string.Join(", ", keys) is { Length: > 0 } listed ? listed : "none";
}
