using System.Numerics;
using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Characters.Workflows;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;

namespace DmTool.Application.Characters;

internal sealed class CharacterStepCheck
{
    public const string Overspent = "The purchases cost more than the money of the character, remove some of them.";

    private readonly CharacterRuleSession _session;
    private readonly PluginWorkflow _workflow;
    private readonly IReadOnlyDictionary<string, bool> _ruleOptions;
    private readonly string? _kept;
    private readonly string _locale;
    private readonly string? _finished;
    private readonly IReadOnlyList<JsonElement> _purchasesBefore;
    private readonly Dictionary<(string Operation, string Step, string Character), JsonElement> _answers = [];

    public CharacterStepCheck(
        CharacterRuleSession session,
        Character character,
        Campaign? campaign,
        RulePlugin plugin,
        PluginWorkflow workflow,
        string locale)
    {
        _session = session;
        _workflow = workflow;
        _locale = locale;
        _ruleOptions = PluginRuleOptions.Of(plugin.Pack, character, campaign);
        _kept = character.State is { } finished ? CharacterState.KeptOf(finished, workflow) : null;
        _finished = character.State is { } earlier ? CharacterAdditions.AddTo(earlier, character.Additions) : null;
        _purchasesBefore = character.State is { } former
            ? CharacterShop.PurchasesOf(CharacterState.Read(former, character.RuleSystemId))
            : [];
    }

    public async Task EnsurePassesAsync(string ruled, JsonElement state, CancellationToken cancellationToken)
    {
        var messages = new List<string>();
        var isUnchanged = IsSame(CharacterShop.PurchasesOf(state), _purchasesBefore);
        var hasShop = false;
        foreach (var step in _workflow.Steps.Where(step => step.AppliesTo(state)))
        {
            var (issues, sells) = await IssuesAsync(step, ruled, state, cancellationToken);
            messages.AddRange(issues.Select(issue => issue.Message));
            hasShop |= sells;
        }

        // A finished character keeps its purchases through a workflow without a shop
        if (!hasShop && !isUnchanged)
        {
            messages.Add("Purchases change only where there is a shop, keep them as they were.");
        }

        if (messages.Count > 0)
        {
            throw new CharacterIncompleteException([.. messages.Distinct(StringComparer.Ordinal)]);
        }
    }

    // What validateStep and the shop refuse in one step, and whether purchases were judged there
    public async Task<(IReadOnlyList<StepIssue> Issues, bool Sells)> IssuesAsync(
        PluginWorkflowStep step, string ruled, JsonElement state, CancellationToken cancellationToken)
    {
        var found = new List<StepIssue>();
        var (problems, sells) = await ShopProblemsAsync(step, ruled, state, cancellationToken);
        found.AddRange(problems.Select(problem => new StepIssue(problem)));

        var issues = await InvokeAsync(
            PluginOperation.ValidateStep, step, ruled, RulePluginSchemas.StepIssues, cancellationToken);
        found.AddRange(issues.EnumerateArray().Select(issue => new StepIssue(
            issue.GetProperty("message").GetString()!,
            issue.TryGetProperty("choice", out var choice) ? choice.GetString() : null)));

        return (found, sells);
    }

    private async Task<(IReadOnlyList<string> Problems, bool Sells)> ShopProblemsAsync(
        PluginWorkflowStep step, string ruled, JsonElement state, CancellationToken cancellationToken)
    {
        var purchases = CharacterShop.PurchasesOf(state);
        if (purchases.Count + _purchasesBefore.Count == 0
            || step.Kind != PluginWorkflowStep.EquipmentKind
            || await ShopOfAsync(step, ruled, cancellationToken) is not { } shop)
        {
            return ([], false);
        }

        // A price that rose later must not block another change of a finished character
        var isJudged = !IsSame(purchases, _purchasesBefore) || await IsPoorerAsync(shop, step, cancellationToken);
        return (isJudged ? [.. await ProblemsOfAsync(shop, purchases, cancellationToken)] : [], true);
    }

    public Task<JsonElement> OptionsAsync(PluginWorkflowStep step, string ruled, CancellationToken cancellationToken) =>
        InvokeAsync(PluginOperation.Options, step, ruled, RulePluginSchemas.StepOptions, cancellationToken);

    // Like choicesOfOfferedStep of the app
    public async Task<IReadOnlyList<(string Key, JsonElement Choice)>> ChoicesOfAsync(
        PluginWorkflowStep step, JsonElement options, JsonElement state, CancellationToken cancellationToken) =>
        options.TryGetProperty("choices", out _) || step.Choices is not null || step.Kind == PluginWorkflowStep.ChoicesKind
            ? await ChoicesOfAnyStepAsync(step, options, state, cancellationToken)
            : [];

    // Like choicesOfStep of the app, which also decides whether a step is empty
    public async Task<IReadOnlyList<(string Key, JsonElement Choice)>> ChoicesOfAnyStepAsync(
        PluginWorkflowStep step, JsonElement options, JsonElement state, CancellationToken cancellationToken)
    {
        if (options.TryGetProperty("choices", out var offered))
        {
            return [.. offered.EnumerateArray().Select(open => (open.GetProperty("key").GetString()!, open.GetProperty("choice")))];
        }

        return step.Choices is { } declared
            ? [.. declared.EnumerateArray().Select(choice => ($"{_workflow.Id}#{IdOf(choice)}", choice))]
            : await CharacterTrace.OpenChoicesAsync(
                state,
                id => _session.FindEntryAsync(id, cancellationToken),
                ids => _session.LoadAllAsync(ids, cancellationToken));
    }

    private static bool IsSame(IReadOnlyList<JsonElement> purchases, IReadOnlyList<JsonElement> before) =>
        purchases.Count == before.Count
        && purchases.Zip(before).All(pair => JsonElement.DeepEquals(pair.First, pair.Second));

    private async Task<bool> IsPoorerAsync(
        CharacterShop shop, PluginWorkflowStep step, CancellationToken cancellationToken) =>
        _finished is null
        || await ShopOfAsync(step, _finished, cancellationToken) is not { } before
        || shop.Budget < before.Budget;

    private async Task<CharacterShop?> ShopOfAsync(
        PluginWorkflowStep step, string character, CancellationToken cancellationToken)
    {
        var options = await InvokeAsync(
            PluginOperation.Options, step, character, RulePluginSchemas.StepOptions, cancellationToken);
        return options.TryGetProperty("shop", out var shop) ? new CharacterShop(shop) : null;
    }

    private async Task<IReadOnlyList<string>> ProblemsOfAsync(
        CharacterShop shop, IReadOnlyList<JsonElement> purchases, CancellationToken cancellationToken)
    {
        var problems = new List<string>();
        var spent = BigInteger.Zero;
        foreach (var purchase in purchases)
        {
            var entry = await _session.FindEntryAsync(IdOf(purchase), cancellationToken);
            if (shop.WorthOf(purchase, entry) is { } worth)
            {
                spent += worth;
            }
            else
            {
                problems.Add($"'{NameOf(purchase, entry)}' is not sold like this in the shop, remove the purchase.");
            }
        }

        if (spent > shop.Budget)
        {
            problems.Add(Overspent);
        }

        return problems;
    }

    private static string NameOf(JsonElement purchase, JsonElement? entry) =>
        entry is { } found && found.GetProperty("name").TryGetProperty(LocalizedText.Fallback, out var name)
            ? name.GetString()!
            : IdOf(purchase);

    public async Task<IReadOnlyDictionary<string, JsonElement>> OfferedChoicesAsync(
        string ruled, JsonElement state, CancellationToken cancellationToken)
    {
        var found = new Dictionary<string, JsonElement>(StringComparer.Ordinal);
        foreach (var step in _workflow.Steps.Where(step => step.AppliesTo(state)))
        {
            var options = await OptionsAsync(step, ruled, cancellationToken);
            foreach (var (key, choice) in await ChoicesOfAsync(step, options, state, cancellationToken))
            {
                found.TryAdd(key, choice);
            }
        }

        return found;
    }

    private static string IdOf(JsonElement element) => element.GetProperty("id").GetString()!;

    private async Task<JsonElement> InvokeAsync(
        string operation,
        PluginWorkflowStep step,
        string ruled,
        string outputDefinition,
        CancellationToken cancellationToken)
    {
        // The hooks are pure, the same draft gets the same answer
        if (_answers.TryGetValue((operation, step.Id, ruled), out var known))
        {
            return known;
        }

        var request = new JsonObject
        {
            ["workflow"] = _workflow.Id,
            ["step"] = step.Id,
            ["character"] = JsonNode.Parse(ruled),
        };
        if (_ruleOptions.Count > 0)
        {
            request["ruleOptions"] = new JsonObject(
                _ruleOptions.Select(option => KeyValuePair.Create(option.Key, (JsonNode?)option.Value)));
        }

        if (_kept is not null)
        {
            request["kept"] = JsonNode.Parse(_kept);
        }

        var response = await _session.InvokeAsync(
            operation,
            (RulePluginSchemas.StepRequest, JsonSerializer.SerializeToElement(request)),
            outputDefinition,
            0,
            _locale,
            cancellationToken);
        return _answers[(operation, step.Id, ruled)] = response.Result;
    }
}
