using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.RulePlugins;
using DmTool.Domain;
using Mediator;
using NodaTime;

namespace DmTool.Application.Characters.Commands.SaveCharacterDraft;

public sealed class SaveCharacterDraftCommandHandler(
    ICharacterRepository characters,
    IRulePluginRepository plugins,
    CharacterAccess access,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<SaveCharacterDraftCommand, CharacterResponse>
{
    public async ValueTask<CharacterResponse> Handle(SaveCharacterDraftCommand command, CancellationToken cancellationToken)
    {
        var character = await characters.LoadLiveAsync(command.CharacterId, cancellationToken);
        var campaign = await access.AuthorizeAsync(character, policy, cancellationToken);
        var draft = character.Draft ?? throw new DomainException("This character has no open workflow.");

        CharacterState.Read(command.State, campaign);
        var (plugin, _) = await plugins.ResolveForAsync(campaign, cancellationToken);
        PluginWorkflow.Find(plugin.Require(campaign).Pack, draft.WorkflowId).EnsureHasStep(command.StepId);

        character.SaveDraft(command.StepId, command.State, command.Name, clock.GetCurrentInstant());
        await characters.UpdateAsync(character, cancellationToken);

        return character.ToResponse(viewerCanEdit: true);
    }
}
