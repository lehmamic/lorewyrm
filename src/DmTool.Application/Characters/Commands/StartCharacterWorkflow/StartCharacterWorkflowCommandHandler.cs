using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Exceptions;
using Mediator;
using NodaTime;

namespace DmTool.Application.Characters.Commands.StartCharacterWorkflow;

public sealed class StartCharacterWorkflowCommandHandler(
    ICharacterRepository characters,
    CharacterRules rules,
    CharacterAccess access,
    CharacterResponses responses,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<StartCharacterWorkflowCommand, CharacterResponse>
{
    public async ValueTask<CharacterResponse> Handle(StartCharacterWorkflowCommand command, CancellationToken cancellationToken)
    {
        var character = await characters.LoadLiveAsync(command.CharacterId, cancellationToken);
        var campaign = await access.AuthorizeAsync(character, policy, cancellationToken);
        var state = character.RequireFinishedState();

        CharacterState.Read(state, character.RuleSystemId);
        var plugin = (await rules.ResolveAsync(character, campaign, cancellationToken)).RequirePlugin();
        var workflow = PluginWorkflow.Find(plugin.Pack, command.WorkflowId);
        if (workflow.Kind == PluginWorkflow.Create)
        {
            throw new InvalidInputException($"The workflow '{workflow.Id}' only creates new characters.");
        }

        character.StartWorkflow(
            workflow.Id,
            workflow.FirstStep.Id,
            CharacterState.ForWorkflow(state, workflow),
            clock.GetCurrentInstant());
        await characters.UpdateAsync(character, cancellationToken);

        return await responses.CreateAsync(character, cancellationToken);
    }
}
