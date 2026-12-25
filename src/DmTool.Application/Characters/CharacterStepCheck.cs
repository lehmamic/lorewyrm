using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.RulePlugins;

namespace DmTool.Application.Characters;

internal sealed class CharacterStepCheck
{
    private readonly CharacterRuleSession _session;
    private readonly PluginWorkflow _workflow;
    private readonly IReadOnlyDictionary<string, bool> _ruleOptions;
    private readonly string? _kept;
    private readonly string _locale;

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
        _kept = _ruleOptions.Count > 0 && character.State is { } finished
            ? CharacterState.KeptOf(finished, workflow)
            : null;
    }

    public async Task EnsurePassesAsync(string ruled, JsonElement state, CancellationToken cancellationToken)
    {
        var messages = new List<string>();
        foreach (var step in _workflow.Steps.Where(step => step.AppliesTo(state)))
        {
            var issues = await InvokeAsync(
                PluginOperation.ValidateStep, step, ruled, RulePluginSchemas.StepIssues, cancellationToken);
            messages.AddRange(issues.EnumerateArray().Select(issue => issue.GetProperty("message").GetString()!));
        }

        if (messages.Count > 0)
        {
            throw new CharacterIncompleteException([.. messages.Distinct(StringComparer.Ordinal)]);
        }
    }

    public async Task<JsonElement?> FindChoiceAsync(
        string ruled, JsonElement state, string key, CancellationToken cancellationToken)
    {
        foreach (var step in _workflow.Steps.Where(step => step.AppliesTo(state)))
        {
            var options = await InvokeAsync(
                PluginOperation.Options, step, ruled, RulePluginSchemas.StepOptions, cancellationToken);
            if (options.TryGetProperty("choices", out var offered))
            {
                foreach (var open in offered.EnumerateArray())
                {
                    if (open.GetProperty("key").GetString() == key)
                    {
                        return open.GetProperty("choice");
                    }
                }
            }
            else if (step.Choices is { } declared)
            {
                foreach (var choice in declared.EnumerateArray())
                {
                    if ($"{_workflow.Id}#{IdOf(choice)}" == key)
                    {
                        return choice;
                    }
                }
            }
            else if (step.Kind == PluginWorkflowStep.ChoicesKind
                     && await FindChoiceOfEntryAsync(state, key, cancellationToken) is { } found)
            {
                return found;
            }
        }

        return null;
    }

    private async Task<JsonElement?> FindChoiceOfEntryAsync(
        JsonElement state, string key, CancellationToken cancellationToken)
    {
        var parts = key.Split('#', 2);
        if (parts.Length != 2
            || !OwnedEntries(state).Contains(parts[0], StringComparer.Ordinal)
            || await _session.FindEntryAsync(parts[0], cancellationToken) is not { } entry)
        {
            return null;
        }

        foreach (var choice in PluginPackReferences.EntryChoices(entry))
        {
            if (IdOf(choice) == parts[1])
            {
                return choice;
            }
        }

        return null;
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
