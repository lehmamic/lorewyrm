using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Compendium;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.RulePlugins;
using NodaTime;

namespace DmTool.Application.Characters;

internal sealed class CharacterDraftSaver(
    ICharacterRepository characters,
    CharacterOptions options,
    EntryReplacementCatalog replacements,
    IClock clock)
{
    public async Task SaveAsync(
        Character character,
        Campaign? campaign,
        RulePlugin plugin,
        string stepId,
        string sent,
        string? name,
        CancellationToken cancellationToken)
    {
        var draft = character.RequireDraft();
        var renamed = (await replacements.LoadAsync(character.RuleSystemId, plugin, cancellationToken)).InSentJson(sent);
        var state = CharacterState.Read(renamed, character.RuleSystemId);
        var workflow = PluginWorkflow.Find(plugin.Pack, draft.WorkflowId);
        workflow.EnsureHasStep(stepId);
        CharacterState.EnsureFitsWorkflow(state, draft.State, character.WorkflowBase, workflow);
        await options.EnsureOpenAsync(
            character, state, plugin, await options.AccessAsync(character, campaign, cancellationToken), cancellationToken);

        character.SaveDraft(stepId, renamed, name, clock.GetCurrentInstant());
        await characters.UpdateAsync(character, cancellationToken);
    }
}
