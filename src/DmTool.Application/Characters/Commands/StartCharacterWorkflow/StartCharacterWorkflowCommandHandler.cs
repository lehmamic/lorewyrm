using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Exceptions;
using Mediator;
using NodaTime;

namespace DmTool.Application.Characters.Commands.StartCharacterWorkflow;

public sealed class StartCharacterWorkflowCommandHandler(
    ICharacterRepository characters,
    CharacterLoader loader,
    CharacterRules rules,
    CharacterOptions options,
    CharacterResponses responses,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<StartCharacterWorkflowCommand, CharacterResponse>
{
    public async ValueTask<CharacterResponse> Handle(StartCharacterWorkflowCommand command, CancellationToken cancellationToken)
    {
        var (character, campaign) = await loader.LoadForEditAsync(command.CharacterId, policy, cancellationToken);
        var state = character.RequireFinishedState();

        var finished = CharacterState.Read(
            CharacterAdditions.AddTo(state, character.Additions), character.RuleSystemId);
        var plugin = (await rules.ResolveAsync(character, campaign, cancellationToken)).RequirePlugin();
        var workflow = PluginWorkflow.Find(plugin.Pack, command.WorkflowId);
        if (workflow.Kind == PluginWorkflow.Create)
        {
            throw new InvalidInputException($"The workflow '{workflow.Id}' only creates new characters.");
        }

        workflow.EnsureAppliesTo(finished);
        if (workflow.Kind == PluginWorkflow.Advance)
        {
            await options.EnsureNothingBlocksAsync(
                character,
                finished,
                plugin,
                await options.AccessAsync(character, campaign, cancellationToken),
                cancellationToken);
        }

        character.StartWorkflow(
            workflow.Id,
            workflow.EntryStepId,
            CharacterState.ForWorkflow(state, workflow),
            clock.GetCurrentInstant());
        await characters.UpdateAsync(character, cancellationToken);

        return await responses.CreateAsync(character, cancellationToken);
    }
}
