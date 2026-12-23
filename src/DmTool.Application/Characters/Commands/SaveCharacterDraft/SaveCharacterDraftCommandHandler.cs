using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Characters.Commands.SaveCharacterDraft;

public sealed class SaveCharacterDraftCommandHandler(
    ICharacterRepository characters,
    CharacterRules rules,
    CharacterOptions options,
    CharacterAccess access,
    CharacterResponses responses,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<SaveCharacterDraftCommand, CharacterResponse>
{
    public async ValueTask<CharacterResponse> Handle(SaveCharacterDraftCommand command, CancellationToken cancellationToken)
    {
        var character = await characters.LoadLiveAsync(command.CharacterId, cancellationToken);
        var campaign = await access.AuthorizeAsync(character, policy, cancellationToken);
        var draft = character.RequireDraft();

        var state = CharacterState.Read(command.State, character.RuleSystemId);
        var plugin = (await rules.ResolveAsync(character, campaign, cancellationToken)).RequirePlugin();
        var workflow = PluginWorkflow.Find(plugin.Pack, draft.WorkflowId);
        workflow.EnsureHasStep(command.StepId);
        CharacterState.EnsureFitsWorkflow(state, draft.State, character.State, workflow);
        await options.EnsureOpenAsync(
            character, state, plugin, await options.AccessAsync(character, campaign, cancellationToken), cancellationToken);

        var stateVersion = await rules.StateVersionForClientAsync(character, campaign, command.Client, cancellationToken);
        character.SaveDraft(command.StepId, command.State, command.Name, stateVersion, clock.GetCurrentInstant());
        await characters.UpdateAsync(character, cancellationToken);

        return await responses.CreateAsync(character, cancellationToken);
    }
}
