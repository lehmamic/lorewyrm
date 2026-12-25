using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Authorization;
using DmTool.Application.RulePlugins;
using Mediator;
using NodaTime;

namespace DmTool.Application.Characters.Commands.CompleteCharacterWorkflow;

public sealed class CompleteCharacterWorkflowCommandHandler(
    ICharacterRepository characters,
    CharacterLoader loader,
    CharacterRules rules,
    CharacterOptions options,
    CharacterRuleEngine engine,
    CharacterCalculator calculator,
    CharacterResponses responses,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<CompleteCharacterWorkflowCommand, CharacterResponse>
{
    public async ValueTask<CharacterResponse> Handle(CompleteCharacterWorkflowCommand command, CancellationToken cancellationToken)
    {
        var (character, campaign) = await loader.LoadAsync(command.CharacterId, policy, cancellationToken);
        var draft = character.RequireDraft();

        var ruled = CharacterAdditions.AddTo(draft.State, character.Additions);
        var state = CharacterState.Read(ruled, character.RuleSystemId);
        var ruleSet = await rules.ResolveAsync(character, campaign, cancellationToken);
        var plugin = ruleSet.RequirePlugin();
        var workflow = PluginWorkflow.Find(plugin.Pack, draft.WorkflowId);

        var bookAccess = await options.AccessAsync(character, campaign, cancellationToken);
        await options.EnsureNothingBlocksAsync(character, state, plugin, bookAccess, cancellationToken);

        var session = engine.Open((ruleSet.SystemId, ruleSet.Major), plugin, bookAccess);
        var ruleOptions = PluginRuleOptions.Of(plugin.Pack, character, campaign);
        var kept = ruleOptions.Count > 0 && character.State is { } finished
            ? CharacterState.KeptOf(finished, workflow)
            : null;
        var messages = new List<string>();
        foreach (var step in workflow.Steps.Where(step => step.AppliesTo(state)))
        {
            var request = new JsonObject
            {
                ["workflow"] = workflow.Id,
                ["step"] = step.Id,
                ["character"] = JsonNode.Parse(ruled),
            };
            if (ruleOptions.Count > 0)
            {
                request["ruleOptions"] = new JsonObject(
                    ruleOptions.Select(option => KeyValuePair.Create(option.Key, (JsonNode?)option.Value)));
            }

            if (kept is not null)
            {
                request["kept"] = JsonNode.Parse(kept);
            }

            var issues = await session.InvokeAsync(
                PluginOperation.ValidateStep,
                (RulePluginSchemas.StepRequest, JsonSerializer.SerializeToElement(request)),
                RulePluginSchemas.StepIssues,
                0,
                command.Locale,
                cancellationToken);
            messages.AddRange(issues.Result.EnumerateArray().Select(issue => issue.GetProperty("message").GetString()!));
        }

        if (messages.Count > 0)
        {
            throw new CharacterIncompleteException([.. messages.Distinct(StringComparer.Ordinal)]);
        }

        character.CompleteWorkflow(clock.GetCurrentInstant());
        await calculator.CalculateAsync(character, ruleSet, bookAccess, cancellationToken);
        await characters.UpdateAsync(character, cancellationToken);

        return await responses.CreateAsync(character, cancellationToken);
    }
}
