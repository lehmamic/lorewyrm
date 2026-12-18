using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.RulePlugins;
using DmTool.Domain;
using Mediator;
using NodaTime;

namespace DmTool.Application.Characters.Commands.StartCharacterWorkflow;

public sealed class StartCharacterWorkflowCommandHandler(
    ICharacterRepository characters,
    IRulePluginRepository plugins,
    CharacterAccess access,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<StartCharacterWorkflowCommand, CharacterResponse>
{
    public async ValueTask<CharacterResponse> Handle(StartCharacterWorkflowCommand command, CancellationToken cancellationToken)
    {
        var character = await characters.LoadLiveAsync(command.CharacterId, cancellationToken);
        var campaign = await access.AuthorizeAsync(character, policy, cancellationToken);
        var state = character.State ?? throw new DomainException("Finish creating this character first.");

        CharacterState.Read(state, campaign);
        var (plugin, _) = await plugins.ResolveForAsync(campaign, cancellationToken);
        var workflow = PluginWorkflow.Find(plugin.Require(campaign).Pack, command.WorkflowId);
        if (workflow.Kind == PluginWorkflow.Create)
        {
            throw new DomainException($"The workflow '{workflow.Id}' only creates new characters.");
        }

        character.StartWorkflow(
            workflow.Id,
            workflow.FirstStep.Id,
            CharacterState.ForWorkflow(state, workflow),
            clock.GetCurrentInstant());
        await characters.UpdateAsync(character, cancellationToken);

        return character.ToResponse(viewerCanEdit: true);
    }
}
