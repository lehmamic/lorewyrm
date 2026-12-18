using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Authorization;
using DmTool.Application.RulePlugins;
using DmTool.Domain;
using Mediator;
using NodaTime;

namespace DmTool.Application.Characters.Commands.CompleteCharacterWorkflow;

public sealed class CompleteCharacterWorkflowCommandHandler(
    ICharacterRepository characters,
    IRulePluginRepository plugins,
    IRuleEngine engine,
    CharacterAccess access,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<CompleteCharacterWorkflowCommand, CharacterResponse>
{
    public async ValueTask<CharacterResponse> Handle(CompleteCharacterWorkflowCommand command, CancellationToken cancellationToken)
    {
        var character = await characters.LoadLiveAsync(command.CharacterId, cancellationToken);
        var campaign = await access.AuthorizeAsync(character, policy, cancellationToken);
        var draft = character.Draft ?? throw new DomainException("This character has no open workflow.");

        var state = CharacterState.Read(draft.State, campaign);
        var (resolved, _) = await plugins.ResolveForAsync(campaign, cancellationToken);
        var plugin = resolved.Require(campaign);
        var workflow = PluginWorkflow.Find(plugin.Pack, draft.WorkflowId);

        var messages = new List<string>();
        foreach (var step in workflow.Steps.Where(step => step.AppliesTo(state)))
        {
            var request = new JsonObject
            {
                ["workflow"] = workflow.Id,
                ["step"] = step.Id,
                ["character"] = JsonNode.Parse(draft.State),
            };
            var issues = await engine.InvokeAsync(
                campaign,
                plugin,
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
            throw new DomainException(string.Join(" ", messages.Distinct(StringComparer.Ordinal)));
        }

        character.CompleteWorkflow(clock.GetCurrentInstant());
        await characters.UpdateAsync(character, cancellationToken);

        return character.ToResponse(viewerCanEdit: true);
    }
}
