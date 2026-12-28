using System.Numerics;
using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;

namespace DmTool.Application.Characters;

internal sealed class CharacterStepCheck
{
    private readonly CharacterRuleSession _session;
    private readonly PluginWorkflow _workflow;
    private readonly IReadOnlyDictionary<string, bool> _ruleOptions;
    private readonly string? _kept;
    private readonly string _locale;
    private readonly IReadOnlyList<JsonElement> _purchasesBefore;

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
        _purchasesBefore = character.State is { } former
            ? CharacterShop.PurchasesOf(CharacterState.Read(former, character.RuleSystemId))
            : [];
    }

    public async Task EnsurePassesAsync(string ruled, JsonElement state, CancellationToken cancellationToken)
    {
        var messages = new List<string>();
        var purchases = CharacterShop.PurchasesOf(state);
        var hasShop = false;
        foreach (var step in _workflow.Steps.Where(step => step.AppliesTo(state)))
        {
            if (purchases.Count > 0 && step.Kind == PluginWorkflowStep.EquipmentKind)
            {
                var options = await InvokeAsync(
                    PluginOperation.Options, step, ruled, RulePluginSchemas.StepOptions, cancellationToken);
                if (options.TryGetProperty("shop", out var shop))
                {
                    hasShop = true;
                    messages.AddRange(await ProblemsOfAsync(new CharacterShop(shop), purchases, cancellationToken));
                }
            }

            var issues = await InvokeAsync(
                PluginOperation.ValidateStep, step, ruled, RulePluginSchemas.StepIssues, cancellationToken);
            messages.AddRange(issues.EnumerateArray().Select(issue => issue.GetProperty("message").GetString()!));
        }

        // A finished character keeps its purchases through a workflow without a shop
        if (!hasShop && !(purchases.Count == _purchasesBefore.Count
                          && purchases.Zip(_purchasesBefore).All(pair => JsonElement.DeepEquals(pair.First, pair.Second))))
        {
            messages.Add("Purchases change only where there is a shop, keep them as they were.");
        }

        if (messages.Count > 0)
        {
            throw new CharacterIncompleteException([.. messages.Distinct(StringComparer.Ordinal)]);
        }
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
            problems.Add("The purchases cost more than the money of the character, remove some of them.");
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
            var options = await InvokeAsync(
                PluginOperation.Options, step, ruled, RulePluginSchemas.StepOptions, cancellationToken);
            if (options.TryGetProperty("choices", out var offered))
            {
                foreach (var open in offered.EnumerateArray())
                {
                    found.TryAdd(open.GetProperty("key").GetString()!, open.GetProperty("choice"));
                }
            }
            else if (step.Choices is { } declared)
            {
                foreach (var choice in declared.EnumerateArray())
                {
                    found.TryAdd($"{_workflow.Id}#{IdOf(choice)}", choice);
                }
            }
            else if (step.Kind == PluginWorkflowStep.ChoicesKind)
            {
                foreach (var id in OwnedEntries(state).Distinct(StringComparer.Ordinal))
                {
                    if (await _session.FindEntryAsync(id, cancellationToken) is not { } entry)
                    {
                        continue;
                    }

                    foreach (var (key, choice) in PluginPackReferences.OpenEntryChoices(entry, state))
                    {
                        found.TryAdd(key, choice);
                    }
                }
            }
        }

        return found;
    }

    private static IEnumerable<string> OwnedEntries(JsonElement owner) =>
        owner.TryGetProperty(owner.TryGetProperty("entries", out _) ? "entries" : "children", out var entries)
            ? entries.EnumerateArray().SelectMany(entry => OwnedEntries(entry).Prepend(IdOf(entry)))
            : [];

    private static string IdOf(JsonElement element) => element.GetProperty("id").GetString()!;

    private async Task<JsonElement> InvokeAsync(
        string operation,
        PluginWorkflowStep step,
        string ruled,
        string outputDefinition,
        CancellationToken cancellationToken)
    {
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
        return response.Result;
    }
}
