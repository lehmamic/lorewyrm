using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Compendium;
using DmTool.Application.Migrations;
using Mediator;
using NodaTime;

namespace DmTool.Application.Characters.Commands.SaveCharacterDraft;

public sealed class SaveCharacterDraftCommandHandler(
    ICharacterRepository characters,
    CharacterLoader loader,
    CharacterRules rules,
    CharacterOptions options,
    EntryReplacementCatalog replacements,
    CharacterResponses responses,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<SaveCharacterDraftCommand, CharacterResponse>
{
    public async ValueTask<CharacterResponse> Handle(SaveCharacterDraftCommand command, CancellationToken cancellationToken)
    {
        var (character, campaign) = await loader.LoadAsync(command.CharacterId, policy, cancellationToken);
        character.StateVersion.EnsureIsStill(command.StateVersion);

        var draft = character.RequireDraft();

        var plugin = (await rules.ResolveAsync(character, campaign, cancellationToken)).RequirePlugin();
        var sent = (await replacements.LoadAsync(character.RuleSystemId, plugin, cancellationToken))
            .InSentJson(command.State);
        var state = CharacterState.Read(sent, character.RuleSystemId);
        var workflow = PluginWorkflow.Find(plugin.Pack, draft.WorkflowId);
        workflow.EnsureHasStep(command.StepId);
        CharacterState.EnsureFitsWorkflow(state, draft.State, character.State, workflow);
        await options.EnsureOpenAsync(
            character, state, plugin, await options.AccessAsync(character, campaign, cancellationToken), cancellationToken);

        character.SaveDraft(command.StepId, sent, command.Name, clock.GetCurrentInstant());
        await characters.UpdateAsync(character, cancellationToken);

        return await responses.CreateAsync(character, cancellationToken);
    }
}
