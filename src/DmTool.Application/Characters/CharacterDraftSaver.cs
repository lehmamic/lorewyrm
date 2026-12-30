using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Compendium;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using NodaTime;

namespace DmTool.Application.Characters;

internal sealed class CharacterDraftSaver(
    ICharacterRepository characters,
    CharacterOptions options,
    CharacterRuleEngine engine,
    EntryReplacementCatalog replacements,
    IClock clock)
{
    public async Task SaveAsync(
        Character character,
        Campaign? campaign,
        CharacterRuleSet ruleSet,
        string stepId,
        string sent,
        string? name,
        CancellationToken cancellationToken)
    {
        var draft = character.RequireDraft();
        var plugin = ruleSet.RequirePlugin();
        var renamed = (await replacements.LoadAsync(character.RuleSystemId, plugin, cancellationToken)).InSentJson(sent);
        var state = CharacterState.Read(renamed, character.RuleSystemId);
        var workflow = PluginWorkflow.Find(plugin.Pack, draft.WorkflowId);
        workflow.EnsureHasStep(stepId);
        CharacterState.EnsureFitsWorkflow(state, draft.State, character.WorkflowBase, workflow);
        var bookAccess = await options.AccessAsync(character, campaign, cancellationToken);
        var session = engine.Open((ruleSet.SystemId, ruleSet.Major), plugin, bookAccess);
        var offers = new OfferedEntries(options, character.RuleSystemId, plugin, bookAccess, session);
        var check = new CharacterStepCheck(session, character, campaign, plugin, workflow, offers, LocalizedText.Fallback);
        await EarlierChoices.EnsureOfferedAsync(character, workflow, renamed, check, cancellationToken);
        await options.EnsureOpenAsync(character, state, plugin, bookAccess, cancellationToken);

        character.SaveDraft(stepId, renamed, name, clock.GetCurrentInstant());
        await characters.UpdateAsync(character, cancellationToken);
    }
}
