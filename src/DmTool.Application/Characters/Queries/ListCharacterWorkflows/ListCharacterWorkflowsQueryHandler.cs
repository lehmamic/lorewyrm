using DmTool.Application.Authorization;
using DmTool.Application.Characters.Workflows;
using Mediator;

namespace DmTool.Application.Characters.Queries.ListCharacterWorkflows;

public sealed class ListCharacterWorkflowsQueryHandler(
    CharacterLoader loader, CharacterRules rules, IAuthorizationPolicy policy)
    : IQueryHandler<ListCharacterWorkflowsQuery, CharacterWorkflowsResponse>
{
    public async ValueTask<CharacterWorkflowsResponse> Handle(
        ListCharacterWorkflowsQuery query, CancellationToken cancellationToken)
    {
        var (character, campaign) = await loader.LoadForEditAsync(query.CharacterId, policy, cancellationToken);
        var plugin = (await rules.ResolveAsync(character, campaign, cancellationToken)).RequirePlugin();
        var all = PluginWorkflow.AllOf(plugin.Pack);
        var finished = character.State is { } state
            ? CharacterState.Read(CharacterAdditions.AddTo(state, character.Additions), character.RuleSystemId)
            : (System.Text.Json.JsonElement?)null;

        WorkflowSummaryResponse Summary(PluginWorkflow workflow, bool isAvailable) =>
            new(workflow.Id, PluginTexts.In(workflow.Label, query.Locale) ?? workflow.Id, workflow.Kind, isAvailable);

        return new CharacterWorkflowsResponse(
            character.Id.Value,
            finished is { } owned
                ? [.. all.Where(workflow => workflow.Kind != PluginWorkflow.Create)
                    .Select(workflow => Summary(workflow, character.Draft is null && workflow.IsAvailableTo(owned)))]
                : [],
            character.Draft is { } draft
                ? new OpenWorkflowResponse(
                    draft.WorkflowId,
                    PluginTexts.In(all.FirstOrDefault(workflow => workflow.Id == draft.WorkflowId)?.Label, query.Locale)
                        ?? draft.WorkflowId,
                    draft.StepId)
                : null);
    }
}
