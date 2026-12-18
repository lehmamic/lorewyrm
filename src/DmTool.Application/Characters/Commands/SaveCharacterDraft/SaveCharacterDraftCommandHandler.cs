using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Characters.Commands.SaveCharacterDraft;

public sealed class SaveCharacterDraftCommandHandler(
    ICharacterRepository characters,
    CharacterRules rules,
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

        CharacterState.Read(command.State, character.RuleSystemId);
        var plugin = (await rules.ResolveAsync(character, campaign, cancellationToken)).RequirePlugin();
        PluginWorkflow.Find(plugin.Pack, draft.WorkflowId).EnsureHasStep(command.StepId);

        character.SaveDraft(command.StepId, command.State, command.Name, clock.GetCurrentInstant());
        await characters.UpdateAsync(character, cancellationToken);

        return await responses.CreateAsync(character, cancellationToken);
    }
}
