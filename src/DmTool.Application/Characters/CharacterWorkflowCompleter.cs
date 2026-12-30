using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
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
            character.CompleteWorkflow(now);
            await calculator.CalculateAsync(character, ruleSet, bookAccess, cancellationToken);
        }

        await characters.UpdateAsync(character, cancellationToken);

        return new CompletedWorkflow(character, campaign, ruleSet, bookAccess);
    }
}
