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
    CharacterRules rules,
    CharacterOptions options,
    CharacterRuleEngine engine,
    CharacterCalculator calculator,
    CharacterAccess access,
    CharacterResponses responses,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<CompleteCharacterWorkflowCommand, CharacterResponse>
{
    public async ValueTask<CharacterResponse> Handle(CompleteCharacterWorkflowCommand command, CancellationToken cancellationToken)
    {
        var character = await characters.LoadLiveAsync(command.CharacterId, cancellationToken);
        var campaign = await access.AuthorizeAsync(character, policy, cancellationToken);
        var draft = character.RequireDraft();

        var state = CharacterState.Read(draft.State, character.RuleSystemId);
        var ruleSet = await rules.ResolveAsync(character, campaign, cancellationToken);
        var plugin = ruleSet.RequirePlugin();
        var workflow = PluginWorkflow.Find(plugin.Pack, draft.WorkflowId);

        var bookAccess = await options.AccessAsync(character, campaign, cancellationToken);
        await options.EnsureNothingBlocksAsync(character, state, plugin, bookAccess, cancellationToken);

        var session = engine.Open((ruleSet.SystemId, ruleSet.Major), plugin, bookAccess);
        var messages = new List<string>();
        foreach (var step in workflow.Steps.Where(step => step.AppliesTo(state)))
        {
            var request = new JsonObject
            {
                ["workflow"] = workflow.Id,
                ["step"] = step.Id,
                ["character"] = JsonNode.Parse(draft.State),
            };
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

        var stateVersion = await rules.StateVersionForClientAsync(character, campaign, command.Client, cancellationToken);
        character.CompleteWorkflow(stateVersion, clock.GetCurrentInstant());
        await calculator.CalculateAsync(character, ruleSet, bookAccess, cancellationToken);
        await characters.UpdateAsync(character, cancellationToken);

        return await responses.CreateAsync(character, cancellationToken);
    }
}
