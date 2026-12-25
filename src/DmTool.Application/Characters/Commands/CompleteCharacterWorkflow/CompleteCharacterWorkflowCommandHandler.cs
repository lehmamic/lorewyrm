using DmTool.Application.Abstractions.Persistence;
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
        await new CharacterStepCheck(session, character, campaign, plugin, workflow, command.Locale)
            .EnsurePassesAsync(ruled, state, cancellationToken);

        character.CompleteWorkflow(clock.GetCurrentInstant());
        await calculator.CalculateAsync(character, ruleSet, bookAccess, cancellationToken);
        await characters.UpdateAsync(character, cancellationToken);

        return await responses.CreateAsync(character, cancellationToken);
    }
}
