using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Characters.Play;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using NodaTime;

namespace DmTool.Application.Characters;

internal sealed class CharacterWorkflowCompleter(
    ICharacterRepository characters,
    CharacterLoader loader,
    CharacterRules rules,
    CharacterOptions options,
    CharacterRuleEngine engine,
    CharacterCalculator calculator,
    IAuthorizationPolicy policy,
    IClock clock)
{
    public async Task<CompletedWorkflow> CompleteAsync(
        CharacterId id, string locale, int? level, CancellationToken cancellationToken)
    {
        var (character, campaign) = await loader.LoadForEditAsync(id, policy, cancellationToken);
        var draft = character.RequireDraft();
        CharacterState.EnsureIsOn(draft.State, level);

        var ruled = CharacterAdditions.AddTo(draft.State, character.Additions);
        var state = CharacterState.Read(ruled, character.RuleSystemId);
        var ruleSet = await rules.ResolveAsync(character, campaign, cancellationToken);
        var plugin = ruleSet.RequirePlugin();
        var workflow = PluginWorkflow.Find(plugin.Pack, draft.WorkflowId);

        var bookAccess = await options.AccessAsync(character, campaign, cancellationToken);
        await options.EnsureNothingBlocksAsync(character, state, plugin, bookAccess, cancellationToken);

        var session = engine.Open((ruleSet.SystemId, ruleSet.Major), plugin, bookAccess);
        var offers = new OfferedEntries(options, character.RuleSystemId, plugin, bookAccess, session);
        var check = new CharacterStepCheck(session, character, campaign, plugin, workflow, offers, locale);
        await EarlierChoices.EnsureOfferedAsync(character, workflow, draft.State, check, cancellationToken);
        await check.EnsurePassesAsync(ruled, state, cancellationToken);

        var now = clock.GetCurrentInstant();
        if (await CreationAscent.FindNextAsync(character, plugin, session, cancellationToken) is { } next)
        {
            character.ContinueCreation(next.Workflow.Id, next.Workflow.EntryStepId, next.State, now);
        }
        else
        {
            var owned = engine.OpenForOwned((ruleSet.SystemId, ruleSet.Major), plugin, bookAccess);
            await CompleteAsync(character, owned, now, cancellationToken);
            await calculator.CalculateAsync(character, ruleSet, bookAccess, cancellationToken);
        }

        await characters.UpdateAsync(character, cancellationToken);

        return new CompletedWorkflow(character, campaign, ruleSet, bookAccess);
    }

    // The rules leave a stored inventory alone, so it gets what the workflow changed about the starting one
    private async Task CompleteAsync(
        Character character, CharacterRuleSession session, Instant now, CancellationToken cancellationToken)
    {
        if (!CharacterPlay.HasOwnInventory(character))
        {
            character.CompleteWorkflow(now);
            return;
        }

        var before = await calculator.FindStartingInventoryAsync(character, session, cancellationToken);
        character.CompleteWorkflow(now);
        var after = await calculator.FindStartingInventoryAsync(character, session, cancellationToken);
        if (before is null || after is null)
        {
            return;
        }

        var play = CharacterPlay.Read(character.Play);
        var editor = new InventoryEditor(
            play[CharacterPlay.Inventory] as JsonObject,
            CharacterPlay.CalculatedInventoryOf(character),
            play[CharacterPlay.InventoryOrder] as JsonArray);
        editor.ApplyStartingChange(before, after);
        if (editor.Patch() is { Count: > 0 } patch)
        {
            character.ChangePlay(CharacterPlay.Patch(character.Play, patch.ToJsonString()).ToJsonString(), now);
        }
    }
}
