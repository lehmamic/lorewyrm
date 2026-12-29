using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Characters.Workflows;
using DmTool.Application.Exceptions;
using DmTool.Application.RulePlugins;
using Mediator;

namespace DmTool.Application.Characters.Queries.GetCharacterWorkflow;

public sealed class GetCharacterWorkflowQueryHandler(
    CharacterLoader loader,
    CharacterRules rules,
    CharacterOptions options,
    CharacterRuleEngine engine,
    ICompendiumRepository compendium,
    IAuthorizationPolicy policy)
    : IQueryHandler<GetCharacterWorkflowQuery, CharacterWorkflowResponse>
{
    public async ValueTask<CharacterWorkflowResponse> Handle(
        GetCharacterWorkflowQuery query, CancellationToken cancellationToken)
    {
        var (character, campaign) = await loader.LoadAsync(query.CharacterId, policy, cancellationToken);
        var draft = character.RequireDraft();
        var context = await CharacterWorkflowContext.OpenAsync(
            character, campaign, rules, options, engine, compendium, query.Locale, cancellationToken);
        var workflow = context.Workflow;
        if (query.StepId is { } wanted)
        {
            workflow.EnsureHasStep(wanted);
        }

        var stepId = query.StepId ?? draft.StepId;
        var steps = await WorkflowStepReader.ListAsync(context, stepId);
        if (steps.All(step => step.Id != stepId))
        {
            if (query.StepId is not null)
            {
                throw new InvalidInputException($"The step '{stepId}' does not apply to this character.");
            }

            stepId = steps[0].Id;
            steps = [.. steps.Select(step => step with { IsCurrent = step.Id == stepId })];
        }

        var paging = new OptionPaging(
            query.Search,
            Math.Max(query.Offset, 0),
            query.Limit <= 0 ? OptionPaging.DefaultLimit : Math.Min(query.Limit, OptionPaging.MaxLimit));

        return new CharacterWorkflowResponse(
            character.Id.Value,
            character.Name,
            new WorkflowSummaryResponse(
                workflow.Id, PluginTexts.In(workflow.Label, query.Locale) ?? workflow.Id, workflow.Kind, IsAvailable: true),
            steps,
            await WorkflowStepReader.ReadAsync(context, stepId, query.ChoiceKey, paging));
    }
}
